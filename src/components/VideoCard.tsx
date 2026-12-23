import React, { useState } from 'react';
import {
  Check,
  Download,
  Eye,
  FolderCheck,
  Loader2,
  AlertCircle,
  Film,
  ExternalLink,
  Copy,
  Clock,
} from 'lucide-react';
import { VideoDownloadState, VideoItem } from '../types';
import { formatViews } from '../utils/formatters';

interface VideoCardProps {
  video: VideoItem;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onDownloadSingle: (video: VideoItem) => void;
  downloadState: VideoDownloadState;
  isBatchRunning: boolean;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  isSelected,
  onToggleSelect,
  onDownloadSingle,
  downloadState,
  isBatchRunning,
}) => {
  const [imgError, setImgError] = useState(false);
  const [copiedFolder, setCopiedFolder] = useState(false);

  const rawViews = Number(video.view_count ?? video.views ?? video.viewCount ?? 0);
  const numericViewCount = Number.isFinite(rawViews) ? Math.max(0, Math.round(rawViews)) : 0;
  const formattedViews = formatViews(numericViewCount);
  const { status, folder, errorMessage } = downloadState;

  const handleCopyFolder = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!folder) return;
    navigator.clipboard.writeText(folder);
    setCopiedFolder(true);
    setTimeout(() => setCopiedFolder(false), 1800);
  };

  return (
    <article
      className={`group relative flex flex-col rounded-xl bg-zinc-900 border transition-colors duration-150 overflow-hidden ${
        isSelected
          ? 'border-purple-500/40 ring-1 ring-purple-500/30'
          : 'border-zinc-800 hover:border-zinc-700'
      }`}
    >
      {/* Capa vertical 9:16 */}
      <div
        onClick={() => onToggleSelect(video.id)}
        className="relative aspect-[9/16] w-full bg-zinc-950 overflow-hidden cursor-pointer select-none"
      >
        {!imgError && video.thumbnail ? (
          <img
            src={video.thumbnail}
            alt={video.title || 'Capa do vídeo'}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-zinc-950 p-4 text-center">
            <Film className="h-8 w-8 text-zinc-600 mb-2" />
            <span className="text-xs text-zinc-400 line-clamp-2 font-medium">
              {video.title || 'Prévia 9:16'}
            </span>
          </div>
        )}

        {/* Scrim de contraste medido no topo e base */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/75 via-black/30 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
        />

        {/* Checkbox de seleção em violet-500 (canto superior esquerdo) */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(video.id);
          }}
          className="absolute top-3 left-3 z-10"
        >
          <label className="inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect(video.id)}
              aria-label={`Selecionar vídeo ${video.title}`}
              className="sr-only"
            />
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md border transition-colors duration-150 ${
                isSelected
                  ? 'bg-violet-500 border-violet-400 text-white shadow-sm'
                  : 'bg-zinc-950/70 border-white/30 text-transparent hover:border-violet-400/80 backdrop-blur-xs'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          </label>
        </div>

        {/* Badge de visualizações formatadas sobre a imagem em violet-500 */}
        <div
          title={`${numericViewCount.toLocaleString('pt-BR')} visualizações`}
          className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-violet-500 px-2 py-1 text-xs font-semibold text-white shadow-sm border border-violet-400/50 font-mono tabular-nums"
        >
          <Eye className="h-3.5 w-3.5 text-white shrink-0 stroke-[2.25]" />
          <span>{formattedViews}</span>
        </div>

        {/* Botão/ícone discreto no canto inferior direito da capa para abrir a URL original em nova aba */}
        {video.url && (
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title="Abrir vídeo original em nova aba"
            aria-label="Abrir vídeo original em nova aba"
            className="absolute bottom-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-md bg-zinc-950/80 hover:bg-purple-600 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:text-white backdrop-blur-xs transition-colors border border-white/15 hover:border-purple-400"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="sr-only sm:not-sr-only">Original</span>
          </a>
        )}
      </div>

      {/* Corpo do card: Título limitado a 2 linhas + Ação/Status de Download */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3
            title={video.title}
            className="text-xs sm:text-sm font-medium text-zinc-100 leading-snug line-clamp-2 min-h-[2.5rem] flex-1"
          >
            {video.title || 'Vídeo sem legenda'}
          </h3>
          {video.url && (
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Abrir URL original do vídeo em nova aba"
              aria-label="Abrir URL original do vídeo em nova aba"
              className="mt-0.5 shrink-0 rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-violet-400 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Botão / Status de Download com Tooltip do caminho da pasta (folder) */}
        <div className="relative group/tooltip">
          {status === 'downloading' && (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-violet-500/20 border border-violet-500/50 px-3 py-2 text-xs font-semibold text-violet-300 cursor-wait whitespace-nowrap"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-violet-400" />
              <span>Baixando...</span>
            </button>
          )}

          {status === 'queued' && (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-800/80 border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 cursor-wait whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <span>Aguardando fila...</span>
            </button>
          )}

          {status === 'saved' && (
            <>
              <button
                type="button"
                onClick={handleCopyFolder}
                title={folder ? `Salvo em: ${folder} (clique para copiar caminho)` : 'Salvo na pasta local'}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 hover:bg-emerald-500/25 px-3 py-2 text-xs font-semibold text-emerald-400 transition-colors whitespace-nowrap"
              >
                <FolderCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Salvo!</span>
                {folder && (
                  <Copy className="h-3 w-3 ml-1 opacity-75 shrink-0" />
                )}
              </button>

              {/* Tooltip exibindo o caminho retornado em `folder` */}
              {folder && (
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-64 max-w-[90vw] rounded-lg bg-zinc-950 border border-emerald-500/40 p-2.5 shadow-xl text-left"
                >
                  <p className="text-[11px] font-medium text-emerald-400 mb-0.5">
                    {copiedFolder ? 'Caminho copiado!' : 'Salvo na pasta local:'}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-200 break-all leading-relaxed">
                    {folder}
                  </p>
                </div>
              )}
            </>
          )}

          {status === 'error' && (
            <>
              <button
                type="button"
                onClick={() => onDownloadSingle(video)}
                disabled={isBatchRunning}
                title={errorMessage || 'Falha no download. Clique para tentar novamente.'}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 px-3 py-2 text-xs font-semibold text-red-400 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>Erro · Tentar novamente</span>
              </button>

              {errorMessage && (
                <div
                  role="tooltip"
                  className="pointer-events-none opacity-0 group-hover/tooltip:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-60 max-w-[90vw] rounded-lg bg-zinc-950 border border-red-500/40 p-2.5 shadow-xl text-left"
                >
                  <p className="text-[11px] font-medium text-red-400 mb-0.5">
                    Falha ao baixar:
                  </p>
                  <p className="text-[11px] text-zinc-300 break-words leading-snug">
                    {errorMessage}
                  </p>
                </div>
              )}
            </>
          )}

          {status === 'idle' && (
            <button
              type="button"
              onClick={() => onDownloadSingle(video)}
              disabled={isBatchRunning}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white border border-purple-500/40 px-3 py-2 text-xs font-semibold transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Download className="h-3.5 w-3.5 shrink-0 stroke-[2.25]" />
              <span>Baixar</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
