/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  Search,
  Download,
  Loader2,
  CheckSquare,
  Square,
  FolderCheck,
  AlertCircle,
  KeyRound,
  X,
  Copy,
  Check,
  PlayCircle,
  Filter,
  ArrowUpDown,
} from 'lucide-react';
import {
  BrowserCookieOption,
  DownloadVideoPayload,
  DownloadVideoResponse,
  FetchProfilePayload,
  RawFetchProfileResponse,
  ToastItem,
  VideoDownloadState,
  VideoItem,
} from './types';
import {
  buildDemoProfileResponse,
  detectPlatform,
  parseViewsCount,
} from './utils/formatters';
import { VideoCard } from './components/VideoCard';
import { BackendGuideModal } from './components/BackendGuideModal';

const API_BASE_URL = 'http://localhost:8000';
type SortByOption = 'recent' | 'most_viewed' | 'least_viewed';

export default function App() {
  // Search Form State
  const [profileUrl, setProfileUrl] = useState<string>('');
  const [videoLimit, setVideoLimit] = useState<number>(20);
  const [browserCookie, setBrowserCookie] = useState<BrowserCookieOption>('');
  const [isFetchingProfile, setIsFetchingProfile] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  // Profile & Videos State
  const [profileName, setProfileName] = useState<string>('');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortByOption>('recent');

  // Download States per Video ID
  const [downloadStates, setDownloadStates] = useState<
    Record<string, VideoDownloadState>
  >({});
  const [isBatchDownloading, setIsBatchDownloading] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const cancelBatchRef = useRef<boolean>(false);

  // Toast Notifications & Modals
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [copiedToastId, setCopiedToastId] = useState<string | null>(null);

  const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev.slice(0, 3)]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Busca de Vídeos no Backend Local: POST http://localhost:8000/api/fetch-profile
  const handleFetchProfile = async (e?: React.FormEvent, forceDemo = false) => {
    if (e) e.preventDefault();

    const trimmedUrl = profileUrl.trim();
    if (!trimmedUrl && !forceDemo) {
      setFetchError('Cole a URL de um perfil do TikTok, Instagram ou YouTube Shorts.');
      return;
    }

    const sanitizedLimit = Math.max(1, Math.min(200, Number(videoLimit) || 20));
    setIsFetchingProfile(true);
    setFetchError(null);

    const payload: FetchProfilePayload = {
      url: trimmedUrl || 'https://www.tiktok.com/@studio.minimal',
      limit: sanitizedLimit,
      browser: browserCookie || null,
    };

    if (forceDemo) {
      await new Promise((r) => setTimeout(r, 450));
      const demoData = buildDemoProfileResponse(payload.url, payload.limit);
      setIsDemoMode(true);
      setProfileName(demoData.profile_name);
      setVideos(demoData.videos);
      setSelectedIds(new Set(demoData.videos.map((v) => v.id)));
      setDownloadStates({});
      setSearchFilter('');
      setSortBy('recent');
      setIsFetchingProfile(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/fetch-profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errorDetail = `Erro HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          errorDetail = errJson.detail || errJson.error || errJson.message || errorDetail;
        } catch {
          // ignore JSON parse error
        }
        throw new Error(errorDetail);
      }

      const data: RawFetchProfileResponse = await response.json();
      const rawVideos = Array.isArray(data.videos) ? data.videos : [];
      const seenIds = new Set<string>();
      const loadedVideos: VideoItem[] = rawVideos.map((item, idx) => {
        const baseId = String(item.id ?? item.url ?? `clip_${idx + 1}`).trim() || `clip_${idx + 1}`;
        const uniqueId = seenIds.has(baseId) ? `${baseId}_${idx + 1}` : baseId;
        seenIds.add(uniqueId);

        const rawViewValue = item.view_count ?? item.views ?? item.viewCount ?? 0;
        const directNumber = Number(rawViewValue);
        const normalizedViewCount =
          rawViewValue !== '' &&
          rawViewValue !== null &&
          rawViewValue !== undefined &&
          Number.isFinite(directNumber)
            ? Math.max(0, Math.round(directNumber))
            : parseViewsCount(rawViewValue);

        return {
          id: uniqueId,
          title: item.title || item.description || `Vídeo ${idx + 1}`,
          description: item.description,
          thumbnail: item.thumbnail || '',
          view_count: normalizedViewCount,
          url: item.url || '',
        };
      });

      setIsDemoMode(false);
      setProfileName(data.profile_name || 'Perfil Encontrado');
      setVideos(loadedVideos);
      setSelectedIds(new Set(loadedVideos.map((v) => v.id)));
      setDownloadStates({});
      setSearchFilter('');
      setSortBy('recent');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Falha ao conectar ao backend local.';
      setFetchError(
        `Não foi possível conectar a ${API_BASE_URL}/api/fetch-profile (${msg}). Certifique-se de que o seu servidor local na porta 8000 está em execução e com CORS habilitado.`
      );
    } finally {
      setIsFetchingProfile(false);
    }
  };

  // Seleção de cards
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.size === videos.length && videos.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(videos.map((v) => v.id)));
    }
  };

  // Download de um único vídeo: POST http://localhost:8000/api/download
  const executeSingleDownload = async (video: VideoItem): Promise<boolean> => {
    setDownloadStates((prev) => ({
      ...prev,
      [video.id]: { status: 'downloading' },
    }));

    const payload: DownloadVideoPayload = {
      video_url: video.url,
      profile_name: profileName || 'perfil',
      browser: browserCookie || null,
    };

    if (isDemoMode) {
      await new Promise((r) => setTimeout(r, 850));
      const cleanProfile = (profileName || 'studio.minimal').replace(/[^a-zA-Z0-9._@-]/g, '');
      const simulatedFolder = `C:\\Users\\Local\\Downloads\\CleanClip\\${cleanProfile}`;
      setDownloadStates((prev) => ({
        ...prev,
        [video.id]: {
          status: 'saved',
          folder: simulatedFolder,
        },
      }));
      addToast({
        type: 'success',
        title: 'Vídeo salvo com sucesso!',
        videoTitle: video.title,
        folder: simulatedFolder,
      });
      return true;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let errorDetail = `Erro HTTP ${response.status}`;
        try {
          const errJson = await response.json();
          errorDetail = errJson.detail || errJson.error || errJson.message || errorDetail;
        } catch {
          // ignore
        }
        throw new Error(errorDetail);
      }

      const data: DownloadVideoResponse = await response.json();
      const returnedFolder =
        data.folder || data.path || data.output_dir || `Downloads/${profileName}`;

      setDownloadStates((prev) => ({
        ...prev,
        [video.id]: {
          status: 'saved',
          folder: returnedFolder,
        },
      }));

      addToast({
        type: 'success',
        title: 'Salvo na pasta local!',
        videoTitle: video.title,
        folder: returnedFolder,
      });

      return true;
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : 'Erro ao conectar em localhost:8000';

      setDownloadStates((prev) => ({
        ...prev,
        [video.id]: {
          status: 'error',
          errorMessage: errorMsg,
        },
      }));

      addToast({
        type: 'error',
        title: 'Erro ao baixar vídeo',
        videoTitle: video.title,
        message: errorMsg,
      });

      return false;
    }
  };

  // Filtragem por texto e Ordenação imediata ("Mais recentes (padrão)", "Mais vistos", "Menos vistos")
  const sortedVideos = useMemo(() => {
    const query = searchFilter.trim().toLowerCase();
    const filtered = videos.filter((v) => {
      if (!query) return true;
      return (
        (v.title || '').toLowerCase().includes(query) ||
        (v.description || '').toLowerCase().includes(query)
      );
    });

    if (sortBy === 'most_viewed') {
      return [...filtered].sort(
        (a, b) => Number(b.view_count ?? 0) - Number(a.view_count ?? 0)
      );
    }
    if (sortBy === 'least_viewed') {
      return [...filtered].sort(
        (a, b) => Number(a.view_count ?? 0) - Number(b.view_count ?? 0)
      );
    }
    return [...filtered];
  }, [videos, searchFilter, sortBy]);

  // Download em lote: um por vez (sequencial) para não travar o backend
  const handleDownloadSelected = async () => {
    if (isBatchDownloading) return;

    const queue = videos.filter((v) => selectedIds.has(v.id));
    if (queue.length === 0) return;

    setIsBatchDownloading(true);
    cancelBatchRef.current = false;
    setBatchProgress({ current: 1, total: queue.length });

    // Marca os vídeos selecionados (que ainda não estão sendo baixados) como 'queued'
    setDownloadStates((prev) => {
      const next = { ...prev };
      for (const item of queue) {
        next[item.id] = { status: 'queued' };
      }
      return next;
    });

    for (let i = 0; i < queue.length; i++) {
      if (cancelBatchRef.current) {
        // Reverte restantes na fila para idle
        setDownloadStates((prev) => {
          const next = { ...prev };
          for (let j = i; j < queue.length; j++) {
            if (next[queue[j].id]?.status === 'queued') {
              next[queue[j].id] = { status: 'idle' };
            }
          }
          return next;
        });
        break;
      }

      setBatchProgress({ current: i + 1, total: queue.length });
      await executeSingleDownload(queue[i]);
    }

    setIsBatchDownloading(false);
    setBatchProgress(null);
  };

  const handleCancelBatch = () => {
    cancelBatchRef.current = true;
  };

  const handleQuickFillPreset = (sampleUrl: string) => {
    setProfileUrl(sampleUrl);
    setFetchError(null);
  };

  const allSelected = videos.length > 0 && selectedIds.size === videos.length;
  const savedCount = Object.values(downloadStates).filter(
    (s) => s.status === 'saved'
  ).length;
  const errorCount = Object.values(downloadStates).filter(
    (s) => s.status === 'error'
  ).length;
  const detectedPlatform = detectPlatform(profileUrl);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100">
      {/* Top Bar Contract: 3 zonas com gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-zinc-800/90 bg-zinc-900/90 backdrop-blur-xs">
        {/* Zona 1: Nova logo oficial do "C" estilizado em roxo com brilho + Nome CleanClip */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-3 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 group"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl overflow-hidden bg-zinc-950 ring-1 ring-purple-400/40 shadow-[0_0_16px_rgba(168,85,247,0.35)] transition-transform duration-150 group-hover:scale-105">
            <img
              src="/assets/aistudio/image_b539f001.png"
              alt="CleanClip Logo"
              className="h-full w-full object-cover scale-[1.36]"
            />
          </span>
          <span className="bg-gradient-to-r from-white via-purple-100 to-violet-300 bg-clip-text text-transparent">
            CleanClip
          </span>
        </a>

        {/* Zona 2: 4 links rápidos single-line para preencher exemplos de plataformas */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
          <button
            type="button"
            onClick={() =>
              handleQuickFillPreset('https://www.tiktok.com/@creator.vault')
            }
            className="hover:text-violet-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            TikTok
          </button>
          <button
            type="button"
            onClick={() => {
              handleQuickFillPreset('https://www.instagram.com/creator.vault/');
              if (!browserCookie) setBrowserCookie('chrome');
            }}
            className="hover:text-violet-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Instagram
          </button>
          <button
            type="button"
            onClick={() =>
              handleQuickFillPreset(
                'https://www.youtube.com/@creatorvault/shorts'
              )
            }
            className="hover:text-violet-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            YouTube Shorts
          </button>
          <button
            type="button"
            onClick={() => handleFetchProfile(undefined, true)}
            className="hover:text-violet-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Modo Simulador
          </button>
        </nav>

        {/* Zona 3: 1 Ação Primária */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setIsGuideOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-zinc-200 bg-zinc-800/90 hover:bg-zinc-800 border border-purple-500/30 hover:border-purple-400/60 rounded-lg shadow-[0_0_12px_rgba(168,85,247,0.12)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            API Local :8000
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Seção Superior: Barra de Busca no Topo */}
        <section
          aria-label="Barra de busca de perfil"
          className="rounded-2xl bg-zinc-900 border border-zinc-800/90 shadow-[0_0_30px_rgba(139,92,246,0.05)] p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Extrator e Arquivador de Vídeos Verticais
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Liste e baixe vídeos em proporção 9:16 do TikTok, Instagram e YouTube Shorts diretamente para o seu disco via{' '}
                <code className="font-mono text-xs text-violet-400">
                  http://localhost:8000
                </code>
                .
              </p>
            </div>
            {profileUrl.trim() && (
              <span className="text-xs text-violet-400 font-mono whitespace-nowrap">
                Plataforma detectada: {detectedPlatform.label}
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => handleFetchProfile(e, false)}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
          >
            {/* 1. Input para colar a URL do perfil */}
            <div className="lg:col-span-5">
              <label
                htmlFor="profile-url-input"
                className="block text-xs font-semibold text-zinc-300 mb-1.5"
              >
                URL do Perfil (TikTok, Instagram ou YouTube Shorts)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <input
                  id="profile-url-input"
                  type="url"
                  required
                  value={profileUrl}
                  onChange={(e) => setProfileUrl(e.target.value)}
                  placeholder="https://www.tiktok.com/@perfil ou instagram.com/perfil"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/25 pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-zinc-500 transition-colors"
                />
                {profileUrl && (
                  <button
                    type="button"
                    onClick={() => setProfileUrl('')}
                    aria-label="Limpar URL"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. Input numérico para "Quantidade de vídeos" (padrão 20) */}
            <div className="lg:col-span-2">
              <label
                htmlFor="video-limit-input"
                className="block text-xs font-semibold text-zinc-300 mb-1.5"
              >
                Quantidade de vídeos
              </label>
              <input
                id="video-limit-input"
                type="number"
                min={1}
                max={200}
                value={videoLimit}
                onChange={(e) => setVideoLimit(Number(e.target.value))}
                className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/25 px-3.5 py-2.5 text-sm text-white font-mono tabular-nums transition-colors"
              />
            </div>

            {/* 3. Select opcional de "Cookies do navegador" */}
            <div className="lg:col-span-3">
              <label
                htmlFor="browser-cookies-select"
                className="block text-xs font-semibold text-zinc-300 mb-1.5"
              >
                Cookies do navegador (opcional)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                <select
                  id="browser-cookies-select"
                  value={browserCookie}
                  onChange={(e) =>
                    setBrowserCookie(e.target.value as BrowserCookieOption)
                  }
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/25 pl-10 pr-8 py-2.5 text-sm text-white transition-colors cursor-pointer"
                >
                  <option value="">Nenhum</option>
                  <option value="chrome">Chrome</option>
                  <option value="edge">Edge</option>
                  <option value="firefox">Firefox</option>
                </select>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Use se o Instagram pedir login
              </p>
            </div>

            {/* 4. Botão "Buscar Vídeos" com estado de carregamento em purple-600 (hover purple-500) */}
            <div className="lg:col-span-2 lg:pt-[22px]">
              <button
                type="submit"
                disabled={isFetchingProfile}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 active:bg-purple-700 disabled:opacity-60 disabled:pointer-events-none px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_18px_rgba(147,51,234,0.35)] border border-purple-400/30 transition-all cursor-pointer whitespace-nowrap"
              >
                {isFetchingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0 text-white" />
                    <span>Buscando...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4 shrink-0 stroke-[2.25]" />
                    <span>Buscar Vídeos</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Alerta de erro caso localhost:8000 não esteja rodando */}
          {fetchError && (
            <div className="mt-5 rounded-xl bg-red-950/35 border border-red-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-red-200 leading-relaxed">
                  <p className="font-semibold text-red-300">
                    Falha na comunicação com o Backend Local
                  </p>
                  <p className="mt-0.5 text-red-200/90">{fetchError}</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleFetchProfile(undefined, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-violet-400" />
                  <span>Simular Perfil Local</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Ver script :8000</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Estado de Carregamento (Skeleton 9:16 Grid) */}
        {isFetchingProfile && (
          <section aria-label="Carregando vídeos" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-7 w-48 rounded-lg bg-zinc-900 animate-pulse" />
              <div className="h-9 w-44 rounded-lg bg-zinc-900 animate-pulse" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {Array.from({ length: Math.min(videoLimit || 10, 10) }).map(
                (_, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden"
                  >
                    <div className="aspect-[9/16] w-full bg-zinc-800/70 animate-pulse" />
                    <div className="p-3.5 space-y-3">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-full rounded bg-zinc-800 animate-pulse" />
                        <div className="h-3.5 w-2/3 rounded bg-zinc-800 animate-pulse" />
                      </div>
                      <div className="h-8 w-full rounded-lg bg-zinc-800 animate-pulse" />
                    </div>
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* Grade de Vídeos (Encartes) */}
        {!isFetchingProfile && videos.length > 0 && (
          <section aria-label="Grade de vídeos do perfil" className="space-y-5">
            {/* Barra de controle do Perfil Encontrado, Filtro, Ordenação e Ações em Lote */}
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                      {profileName}
                    </h2>
                    {isDemoMode && (
                      <span className="text-xs text-violet-400 font-mono">
                        · Modo Simulador Local
                      </span>
                    )}
                  </div>

                  {/* Metadados limpos sem pílulas (Zero-Pill Metadata Discipline) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                    <span>{videos.length} vídeos listados</span>
                    {searchFilter.trim() && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sortedVideos.length} filtrados</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="text-violet-400 font-semibold">
                      {selectedIds.size} selecionados
                    </span>
                    {savedCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400 font-medium">
                          {savedCount} salvos
                        </span>
                      </>
                    )}
                    {errorCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-400 font-medium">
                          {errorCount} com erro
                        </span>
                      </>
                    )}
                    {browserCookie && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Cookies: {browserCookie}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Controles: Filtro por texto, Ordenação, Selecionar Todos e Baixar Selecionados */}
                <div className="flex flex-wrap items-center gap-3">
                  {/* Campo de filtro por texto para pesquisar palavras-chave no título/legenda */}
                  <div className="relative flex-1 sm:flex-initial sm:w-60">
                    <Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      placeholder="Pesquisar no título/legenda..."
                      aria-label="Pesquisar palavras-chave no título ou legenda dos vídeos"
                      className="w-full rounded-lg bg-zinc-950 border border-zinc-800 focus:border-purple-500 focus:outline-none pl-8 pr-7 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 transition-colors"
                    />
                    {searchFilter && (
                      <button
                        type="button"
                        onClick={() => setSearchFilter('')}
                        aria-label="Limpar filtro de texto"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Seletor de ordenação: "Mais recentes (padrão)", "Mais vistos" e "Menos vistos" */}
                  <div className="relative">
                    <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <select
                      value={sortBy}
                      onChange={(e) =>
                        setSortBy(e.target.value as SortByOption)
                      }
                      aria-label="Ordenar vídeos"
                      className="rounded-lg bg-zinc-950 border border-zinc-800 focus:border-purple-500 focus:outline-none pl-8 pr-7 py-2 text-xs font-medium text-zinc-100 transition-colors cursor-pointer"
                    >
                      <option value="recent">Mais recentes (padrão)</option>
                      <option value="most_viewed">Mais vistos</option>
                      <option value="least_viewed">Menos vistos</option>
                    </select>
                  </div>

                  {/* Botão Selecionar / Desmarcar Todos */}
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    disabled={isBatchDownloading}
                    className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {allSelected ? (
                      <>
                        <CheckSquare className="h-4 w-4 text-violet-400 shrink-0" />
                        <span>Desmarcar Todos</span>
                      </>
                    ) : (
                      <>
                        <Square className="h-4 w-4 text-zinc-400 shrink-0" />
                        <span>Selecionar Todos</span>
                      </>
                    )}
                  </button>

                  {/* Botão Baixar Selecionados em purple-600 (hover purple-500) */}
                  <button
                    type="button"
                    onClick={handleDownloadSelected}
                    disabled={selectedIds.size === 0 || isBatchDownloading}
                    className="inline-flex items-center gap-2 rounded-lg bg-purple-600 hover:bg-purple-500 active:bg-purple-700 disabled:opacity-40 disabled:pointer-events-none px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(147,51,234,0.3)] border border-purple-400/30 transition-all whitespace-nowrap shrink-0 cursor-pointer font-mono tabular-nums"
                  >
                    {isBatchDownloading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin shrink-0 text-white" />
                        <span>Fila em andamento...</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 shrink-0 stroke-[2.25]" />
                        <span>Baixar Selecionados ({selectedIds.size})</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Barra de progresso em violet-500 durante o download em lote */}
              {isBatchDownloading && batchProgress && (
                <div
                  role="region"
                  aria-label="Progresso do download em lote"
                  className="pt-3 border-t border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-2 font-semibold text-violet-300">
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-violet-400" />
                        <span>
                          Baixando {batchProgress.current} de {batchProgress.total}...
                        </span>
                      </span>
                      <span className="text-zinc-400">
                        {Math.round(
                          (batchProgress.current /
                            Math.max(1, batchProgress.total)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                    <progress
                      value={batchProgress.current}
                      max={Math.max(1, batchProgress.total)}
                      className="h-2 w-full overflow-hidden rounded-full bg-zinc-950 [&::-webkit-progress-bar]:bg-zinc-950 [&::-webkit-progress-value]:bg-violet-500 [&::-webkit-progress-value]:transition-all [&::-moz-progress-bar]:bg-violet-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleCancelBatch}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 px-3.5 py-2 text-xs font-semibold text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5 shrink-0" />
                    <span>Cancelar fila</span>
                  </button>
                </div>
              )}
            </div>

            {/* Grid de Cards 9:16 */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {sortedVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  isSelected={selectedIds.has(video.id)}
                  onToggleSelect={handleToggleSelect}
                  onDownloadSingle={executeSingleDownload}
                  downloadState={
                    downloadStates[video.id] || { status: 'idle' }
                  }
                  isBatchRunning={isBatchDownloading}
                />
              ))}
            </div>

            {sortedVideos.length === 0 && (
              <div className="rounded-xl bg-zinc-900 border border-zinc-800 p-8 text-center">
                <p className="text-sm text-zinc-400">
                  Nenhum vídeo encontrado com o filtro "{searchFilter}".
                </p>
              </div>
            )}
          </section>
        )}

        {/* Tela Inicial / Estado Vazio com a Logo Oficial CleanClip e brilho roxo sutil */}
        {!isFetchingProfile && videos.length === 0 && (
          <section
            aria-label="Estado inicial"
            className="relative rounded-2xl bg-zinc-900 border border-zinc-800/90 px-6 py-14 text-center max-w-2xl mx-auto my-6 overflow-hidden"
          >
            {/* Brilho roxo sutil ao fundo da logo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 h-32 w-32 rounded-full bg-purple-600/25 blur-2xl"
            />

            <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl overflow-hidden bg-zinc-950 ring-1 ring-purple-400/40 shadow-[0_0_32px_rgba(168,85,247,0.45)]">
              <img
                src="/assets/aistudio/image_b539f001.png"
                alt="Logotipo oficial CleanClip"
                className="h-full w-full object-cover scale-[1.36]"
              />
            </div>

            <h2 className="relative text-lg sm:text-xl font-bold text-white">
              Pronto para listar vídeos em 9:16
            </h2>
            <p className="relative mt-2 text-sm text-zinc-400 leading-relaxed max-w-lg mx-auto">
              Cole a URL de um perfil do TikTok, Instagram ou YouTube Shorts na barra acima e clique em{' '}
              <strong className="text-zinc-200">Buscar Vídeos</strong> para consultar{' '}
              <code className="font-mono text-xs text-violet-400">
                POST http://localhost:8000/api/fetch-profile
              </code>
              .
            </p>

            <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setProfileUrl('https://www.tiktok.com/@studio.minimal');
                  handleFetchProfile(undefined, true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 px-4 py-2.5 text-xs font-semibold text-white border border-purple-400/30 shadow-[0_0_18px_rgba(147,51,234,0.3)] transition-all cursor-pointer whitespace-nowrap"
              >
                <PlayCircle className="h-4 w-4 text-white stroke-[2.25]" />
                <span>Carregar Perfil de Demonstração (Ex: 12,4 mil / 1,2 mi views)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 hover:border-purple-500/40 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Ver código do servidor localhost:8000</span>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Toasts Flutuantes exibindo o caminho `folder` retornado pelo download */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 flex flex-col gap-2.5 w-96 max-w-[calc(100vw-2rem)]"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl border p-3.5 shadow-2xl backdrop-blur-md transition-all ${
                t.type === 'success'
                  ? 'bg-zinc-900/95 border-emerald-500/45 text-zinc-100'
                  : 'bg-zinc-900/95 border-red-500/45 text-zinc-100'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {t.type === 'success' ? (
                    <FolderCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
                  )}
                  <span
                    className={`text-xs font-bold ${
                      t.type === 'success' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {t.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  className="text-zinc-400 hover:text-zinc-200 p-0.5"
                  aria-label="Fechar notificação"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {t.videoTitle && (
                <p className="mt-1 text-xs text-zinc-300 line-clamp-1">
                  {t.videoTitle}
                </p>
              )}

              {t.folder && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-zinc-950 border border-emerald-500/25 px-2.5 py-1.5">
                  <code className="text-[11px] font-mono text-emerald-300 break-all leading-snug">
                    {t.folder}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(t.folder || '');
                      setCopiedToastId(t.id);
                      setTimeout(() => setCopiedToastId(null), 1500);
                    }}
                    title="Copiar caminho da pasta"
                    className="shrink-0 rounded p-1 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedToastId === t.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              )}

              {t.message && (
                <p className="mt-1.5 text-xs text-red-300/90 leading-snug">
                  {t.message}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rodapé com a versão mini da logo ao lado de "CleanClip • Cliente Local conectado a http://localhost:8000" */}
      <footer className="border-t border-zinc-800/90 bg-zinc-950 py-5 px-6 text-center text-xs text-zinc-500">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md overflow-hidden bg-zinc-900 ring-1 ring-purple-400/35 shadow-[0_0_8px_rgba(168,85,247,0.3)] shrink-0">
              <img
                src="/assets/aistudio/image_b539f001.png"
                alt="CleanClip mini logo"
                className="h-full w-full object-cover scale-[1.36]"
              />
            </span>
            <span>
              <strong className="font-semibold text-zinc-300">CleanClip</strong> • Cliente Local conectado a{' '}
              <code className="font-mono text-violet-400">
                {API_BASE_URL}
              </code>
            </span>
          </span>
          <span>
            Formatos suportados: TikTok · Instagram Reels · YouTube Shorts (9:16)
          </span>
        </div>
      </footer>

      {/* Modal de Especificação do Backend Local */}
      <BackendGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        apiBaseUrl={API_BASE_URL}
      />
    </div>
  );
}
