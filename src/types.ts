export type BrowserCookieOption = '' | 'chrome' | 'edge' | 'firefox';

export interface VideoItem {
  id: string;
  title: string;
  description?: string;
  thumbnail: string;
  view_count: number;
  views?: number | string;
  viewCount?: number | string;
  url: string;
}

export type Video = VideoItem;

export interface RawVideoItem {
  id?: string | number;
  title?: string;
  description?: string;
  thumbnail?: string;
  view_count?: number | string | null;
  views?: number | string | null;
  viewCount?: number | string | null;
  url?: string;
}

export interface FetchProfilePayload {
  url: string;
  limit: number;
  browser: string | null;
}

export interface FetchProfileResponse {
  profile_name: string;
  videos: VideoItem[];
}

export interface RawFetchProfileResponse {
  profile_name?: string;
  videos?: RawVideoItem[];
}

export interface DownloadVideoPayload {
  video_url: string;
  profile_name: string;
  browser: string | null;
}

export interface DownloadVideoResponse {
  folder?: string;
  path?: string;
  output_dir?: string;
  status?: string;
  message?: string;
  error?: string;
}

export type DownloadStatus = 'idle' | 'queued' | 'downloading' | 'saved' | 'error';

export interface VideoDownloadState {
  status: DownloadStatus;
  folder?: string;
  errorMessage?: string;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  videoTitle?: string;
  folder?: string;
  message?: string;
}
