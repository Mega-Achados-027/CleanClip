import { FetchProfileResponse } from '../types';

/**
 * Formata a quantidade de visualizações de forma legível em pt-BR (ex.: 322, 1,2 mil, 26,8 mil, 1,5 mi)
 */
export function formatViews(views: number | string | undefined | null): string {
  if (views === undefined || views === null || views === '') {
    return '0';
  }

  const direct = typeof views === 'number' ? views : Number(views);
  const num = Number.isFinite(direct)
    ? Math.max(0, Math.round(direct))
    : parseViewsCount(views);

  if (!Number.isFinite(num) || num <= 0) {
    return '0';
  }

  return formatNumericViewsPtBr(num);
}

function formatNumericViewsPtBr(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';

  if (num >= 999_950_000) {
    const val = (num / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} bi`;
  }
  if (num >= 999_950) {
    const val = (num / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} mi`;
  }
  if (num >= 1_000) {
    const val = (num / 1_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${val} mil`;
  }
  return Math.round(num).toLocaleString('pt-BR');
}

/**
 * Converte visualizações (número ou string como "26800", "26,8 mil", "12.5K", "1,5 mi", "1.2M") em número inteiro
 */
export function parseViewsCount(views: number | string | undefined | null): number {
  if (views === undefined || views === null || views === '') return 0;
  if (typeof views === 'number') {
    return Number.isFinite(views) ? Math.max(0, Math.round(views)) : 0;
  }

  const trimmed = String(views).trim().toLowerCase();
  if (!trimmed) return 0;

  // Inteiro puro ou decimal puro (ex.: "26800" ou "26800.0")
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 0;
  }

  const match = trimmed.match(/^([\d.,]+)\s*(k|mil|m|mi|b|bi)?$/i);
  if (!match) {
    const raw = Number(trimmed.replace(/[^\d]/g, ''));
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0;
  }

  const suffix = match[2]?.toLowerCase();
  if (suffix) {
    const base = parseFloat(match[1].replace(',', '.'));
    if (Number.isNaN(base)) return 0;
    if (suffix === 'b' || suffix === 'bi') return Math.round(base * 1_000_000_000);
    if (suffix === 'm' || suffix === 'mi') return Math.round(base * 1_000_000);
    if (suffix === 'k' || suffix === 'mil') return Math.round(base * 1_000);
  }

  const cleanInt = Number(match[1].replace(/[.,]/g, ''));
  return Number.isFinite(cleanInt) ? Math.max(0, Math.round(cleanInt)) : 0;
}

export type PlatformType = 'tiktok' | 'instagram' | 'youtube' | 'generic';

export function detectPlatform(url: string): {
  type: PlatformType;
  label: string;
} {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) {
    return { type: 'tiktok', label: 'TikTok' };
  }
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) {
    return { type: 'instagram', label: 'Instagram' };
  }
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return { type: 'youtube', label: 'YouTube Shorts' };
  }
  return { type: 'generic', label: 'Perfil' };
}

const LOCAL_THUMBS = [
  '/src/assets/images/thumb_vertical_setup_desk_1796903220740.jpg',
  '/src/assets/images/thumb_vertical_coffee_pour_1796903222479.jpg',
  '/src/assets/images/thumb_vertical_night_street_1796903224703.jpg',
  '/src/assets/images/thumb_vertical_synth_jam_1796903223669.jpg',
];

export function buildDemoProfileResponse(url: string, limit: number): FetchProfileResponse {
  const cleanUrl = url.trim() || 'https://www.tiktok.com/@studio.minimal';
  const matchHandle = cleanUrl.match(/@([a-zA-Z0-9._-]+)/) || cleanUrl.match(/instagram\.com\/([a-zA-Z0-9._-]+)/);
  const profileName = matchHandle ? `@${matchHandle[1].replace(/^@/, '')}` : '@studio.minimal';

  const sampleTemplates = [
    {
      title: 'Setup minimalista de edição 4K para criadores noturnos — tour completo de iluminação e áudio',
      view_count: 1245000,
      thumb: LOCAL_THUMBS[0],
    },
    {
      title: 'Extração perfeita de espresso em 28 segundos: moagem, distribuição e crema densa',
      view_count: 84200,
      thumb: LOCAL_THUMBS[1],
    },
    {
      title: 'Caminhada noturna por Shinjuku sob chuva — estética cinematográfica 35mm em 9:16',
      view_count: 2390000,
      thumb: LOCAL_THUMBS[2],
    },
    {
      title: 'Patch analógico no sintetizador modular: criando texturas graves para sound design',
      view_count: 19500,
      thumb: LOCAL_THUMBS[3],
    },
    {
      title: 'Como organizar seus projetos brutos por data e perfil sem perder metadados importantes',
      view_count: 12400,
      thumb: LOCAL_THUMBS[0],
    },
    {
      title: 'Rotina matinal no estúdio: café especial e revisão de cortes verticais para Shorts e Reels',
      view_count: 412000,
      thumb: LOCAL_THUMBS[1],
    },
    {
      title: 'Color grading rápido para vídeos verticais gravados em Log com baixa luz',
      view_count: 67800,
      thumb: LOCAL_THUMBS[2],
    },
    {
      title: 'Comparativo de microfones dinâmicos vs condensadores em salas sem tratamento acústico',
      view_count: 154000,
      thumb: LOCAL_THUMBS[3],
    },
  ];

  const count = Math.min(Math.max(1, limit || 20), 40);
  const videos = Array.from({ length: count }, (_, idx) => {
    const tpl = sampleTemplates[idx % sampleTemplates.length];
    const videoId = `vid_${1001 + idx}`;
    const viewCount = Math.round(
      tpl.view_count * (idx < sampleTemplates.length ? 1 : 0.65 + (idx % 5) * 0.15)
    );
    return {
      id: videoId,
      title: idx >= sampleTemplates.length ? `${tpl.title} (Parte ${(idx % 4) + 2})` : tpl.title,
      thumbnail: tpl.thumb,
      view_count: viewCount,
      url: `${cleanUrl.replace(/\/$/, '')}/video/${7392019200 + idx}`,
    };
  });

  return {
    profile_name: profileName,
    videos,
  };
}
