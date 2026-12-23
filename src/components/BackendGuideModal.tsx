import React, { useState } from 'react';
import { X, Copy, Check, Terminal, Server } from 'lucide-react';

interface BackendGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiBaseUrl: string;
}

export const BackendGuideModal: React.FC<BackendGuideModalProps> = ({
  isOpen,
  onClose,
  apiBaseUrl,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const pythonBackendSnippet = `# server.py - Backend Local para CleanClip (FastAPI + yt-dlp)
# Instale: pip install fastapi uvicorn yt-dlp
# Execute: uvicorn server:app --host 0.0.0.0 --port 8000

import os
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import yt_dlp

app = FastAPI(title="CleanClip Local Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DOWNLOAD_DIR = Path.home() / "Downloads" / "CleanClip"

class FetchProfileReq(BaseModel):
    url: str
    limit: int = 20
    browser: Optional[str] = None

class DownloadReq(BaseModel):
    video_url: str
    profile_name: str
    browser: Optional[str] = None

from concurrent.futures import ThreadPoolExecutor

def extract_view_count(entry: dict) -> int:
    if not isinstance(entry, dict):
        return 0
    for key in ("view_count", "play_count", "views", "playCount", "viewCount"):
        val = entry.get(key)
        if val not in (None, "", 0, "0"):
            try:
                return int(float(val))
            except (TypeError, ValueError):
                pass
    stats = entry.get("statistics") or entry.get("stats") or {}
    if isinstance(stats, dict):
        for key in ("playCount", "play_count", "viewCount", "view_count", "views"):
            val = stats.get(key)
            if val not in (None, "", 0, "0"):
                try:
                    return int(float(val))
                except (TypeError, ValueError):
                    pass
    return 0

@app.post("/api/fetch-profile")
def fetch_profile(req: FetchProfileReq):
    max_limit = max(1, min(req.limit, 100))
    ydl_opts = {
        "extract_flat": "in_playlist",
        "playlistend": max_limit,
        "quiet": True,
        "ignoreerrors": True,
    }
    if req.browser:
        ydl_opts["cookiesfrombrowser"] = (req.browser,)

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(req.url, download=False)
        profile_name = info.get("uploader") or info.get("channel") or info.get("title") or "perfil"
        entries = (info.get("entries") or [info])[:max_limit]
        videos = []
        missing_views = []
        for idx, entry in enumerate(entries):
            if not entry:
                continue
            thumbs = entry.get("thumbnails") or []
            thumb_url = entry.get("thumbnail") or (thumbs[-1]["url"] if thumbs else "")
            v_url = entry.get("url") or entry.get("webpage_url") or req.url
            views = extract_view_count(entry)
            videos.append({
                "id": str(entry.get("id") or f"clip_{idx + 1}"),
                "title": entry.get("title") or entry.get("description") or f"Vídeo {idx + 1}",
                "thumbnail": thumb_url,
                "view_count": int(views),
                "url": v_url,
            })
            if views <= 0 and v_url.startswith("http"):
                missing_views.append(len(videos) - 1)

        if missing_views:
            def fetch_full_views(video_url: str) -> int:
                opts = {"extract_flat": False, "skip_download": True, "quiet": True, "noplaylist": True}
                if req.browser:
                    opts["cookiesfrombrowser"] = (req.browser,)
                try:
                    with yt_dlp.YoutubeDL(opts) as detail_ydl:
                        meta = detail_ydl.extract_info(video_url, download=False)
                        return extract_view_count(meta)
                except Exception:
                    return 0

            with ThreadPoolExecutor(max_workers=min(6, len(missing_views))) as pool:
                futures = {pool.submit(fetch_full_views, videos[i]["url"]): i for i in missing_views}
                for fut, i in futures.items():
                    videos[i]["view_count"] = int(fut.result() or 0)

        return {"profile_name": profile_name, "videos": videos}

@app.post("/api/download")
def download_video(req: DownloadReq):
    safe_profile = "".join(c for c in req.profile_name if c.isalnum() or c in ("-", "_", "@")).strip() or "perfil"
    target_folder = BASE_DOWNLOAD_DIR / safe_profile
    target_folder.mkdir(parents=True, exist_ok=True)

    ydl_opts = {
        "outtmpl": str(target_folder / "%(title).80s [%(id)s].%(ext)s"),
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "quiet": True,
    }
    if req.browser:
        ydl_opts["cookiesfrombrowser"] = (req.browser,)

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        ydl.download([req.video_url])

    return {"status": "ok", "folder": str(target_folder)}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(pythonBackendSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-violet-400" />
            <h2 className="text-base font-semibold text-zinc-100">
              Especificação do Backend Local ({apiBaseUrl})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <p className="text-sm text-zinc-300 leading-relaxed">
            O <strong className="text-white">CleanClip</strong> envia requisições HTTP diretamente para o seu servidor em{' '}
            <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-violet-300 font-mono">
              {apiBaseUrl}
            </code>
            . Abaixo estão os contratos de API utilizados e um servidor FastAPI + <code className="font-mono text-xs">yt-dlp</code> pronto para rodar:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-3.5">
              <p className="font-mono font-semibold text-violet-400 mb-1">
                POST /api/fetch-profile
              </p>
              <p className="text-zinc-400 mb-2">
                Recebe <code className="text-zinc-200">{`{ url, limit, browser }`}</code>
              </p>
              <p className="text-zinc-400">
                Retorna <code className="text-zinc-200">{`{ profile_name, videos: [{ id, title, thumbnail, view_count, url }] }`}</code>
              </p>
            </div>
            <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-3.5">
              <p className="font-mono font-semibold text-emerald-400 mb-1">
                POST /api/download
              </p>
              <p className="text-zinc-400 mb-2">
                Recebe <code className="text-zinc-200">{`{ video_url, profile_name, browser }`}</code>
              </p>
              <p className="text-zinc-400">
                Retorna <code className="text-zinc-200">{`{ folder: "/caminho/da/pasta" }`}</code>
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5 bg-zinc-900/60">
              <div className="flex items-center gap-2 text-xs text-zinc-300 font-mono">
                <Terminal className="h-3.5 w-3.5 text-violet-400" />
                <span>server.py</span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-md bg-purple-600 hover:bg-purple-500 px-2.5 py-1 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar script Python</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-zinc-300 overflow-x-auto leading-relaxed">
              <code>{pythonBackendSnippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
