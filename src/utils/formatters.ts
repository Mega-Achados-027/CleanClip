import { FetchProfileResponse } from '../types';

/**
 * Formata a quantidade de visualizações para formato compacto (ex: 12.5K ou 1.2M)
 */
export function formatViews(views: number | string | undefined | null): string {
  if (views === undefined || views === null || views === '') {
    return '0';
  }

  if (typeof views === 'string') {
    const trimmed = views.trim();
    // Se já vier formatado pelo backend como "12.5K" ou "1.2M"
    if (/[KMBkmb]$/.test(trimmed)) {
      return trimmed.toUpperCase();
    }
    const parsed = Number(trimmed.replace(/[,._\s]/g, ''));
    if (Number.isNaN(parsed)) {
      return trimmed;
    }
    return formatNumericViews(parsed);
  }

  return formatNumericViews(views);
}

function formatNumericViews(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '0';

  if (num >= 1_000_000_000) {
    const val = (num / 1_000_000_000).toFixed(1);
    return `${val.endsWith('.0') ? val.slice(0, -2) : val}B`;
  }
  if (num >= 1_000_000) {
    const val = (num / 1_000_000).toFixed(1);
    return `${val.endsWith('.0') ? val.slice(0, -2) : val}M`;
  }
  if (num >= 1_000) {
    const val = (num / 1_000).toFixed(1);
    return `${val.endsWith('.0') ? val.slice(0, -2) : val}K`;
  }
  return num.toString();
}

/**
 * Converte visualizações (número ou string como "12.5K" / "1.2M") em valor numérico para ordenação
 */
export function parseViewsCount(views: number | string | undefined | null): number {
  if (views === undefined || views === null || views === '') return 0;
  if (typeof views === 'number') return Number.isFinite(views) ? views : 0;

  const trimmed = views.trim().toUpperCase();
  const match = trimmed.match(/^([\d.,]+)\s*([KMB])?$/);
  if (!match) {
    const raw = Number(trimmed.replace(/[^\d.-]/g, ''));
    return Number.isFinite(raw) ? raw : 0;
  }

  const base = parseFloat(match[1].replace(',', '.'));
  if (Number.isNaN(base)) return 0;

  const suffix = match[2];
  if (suffix === 'B') return base * 1_000_000_000;
  if (suffix === 'M') return base * 1_000_000;
  if (suffix === 'K') return base * 1_000;
  return base;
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
      views: 1245000,
      thumb: LOCAL_THUMBS[0],
    },
    {
      title: 'Extração perfeita de espresso em 28 segundos: moagem, distribuição e crema densa',
      views: 84200,
      thumb: LOCAL_THUMBS[1],
    },
    {
      title: 'Caminhada noturna por Shinjuku sob chuva — estética cinematográfica 35mm em 9:16',
      views: 2390000,
      thumb: LOCAL_THUMBS[2],
    },
    {
      title: 'Patch analógico no sintetizador modular: criando texturas graves para sound design',
      views: 19500,
      thumb: LOCAL_THUMBS[3],
    },
    {
      title: 'Como organizar seus projetos brutos por data e perfil sem perder metadados importantes',
      views: 12500,
      thumb: LOCAL_THUMBS[0],
    },
    {
      title: 'Rotina matinal no estúdio: café especial e revisão de cortes verticais para Shorts e Reels',
      views: 412000,
      thumb: LOCAL_THUMBS[1],
    },
    {
      title: 'Color grading rápido para vídeos verticais gravados em Log com baixa luz',
      views: 67800,
      thumb: LOCAL_THUMBS[2],
    },
    {
      title: 'Comparativo de microfones dinâmicos vs condensadores em salas sem tratamento acústico',
      views: 154000,
      thumb: LOCAL_THUMBS[3],
    },
  ];

  const count = Math.min(Math.max(1, limit || 20), 40);
  const videos = Array.from({ length: count }, (_, idx) => {
    const tpl = sampleTemplates[idx % sampleTemplates.length];
    const videoId = `vid_${1001 + idx}`;
    return {
      id: videoId,
      title: idx >= sampleTemplates.length ? `${tpl.title} (Parte ${(idx % 4) + 2})` : tpl.title,
      thumbnail: tpl.thumb,
      views: Math.round(tpl.views * (idx < sampleTemplates.length ? 1 : 0.65 + (idx % 5) * 0.15)),
      url: `${cleanUrl.replace(/\/$/, '')}/video/${7392019200 + idx}`,
    };
  });

  return {
    profile_name: profileName,
    videos,
  };
}
