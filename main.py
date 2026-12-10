import os
import re
from pathlib import Path
from typing import Optional

import yt_dlp
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="CleanClip Local API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Define a pasta de saída separada no Windows ou na pasta Download do Android
if os.path.exists("/storage/emulated/0/Download"):
    BASE_DIR = Path("/storage/emulated/0/Download/CleanClip")
else:
    BASE_DIR = Path(__file__).resolve().parent / "Videos_Baixados"

BASE_DIR.mkdir(parents=True, exist_ok=True)


class FetchProfileRequest(BaseModel):
    url: str
    limit: int = 20
    browser: Optional[str] = None


class DownloadRequest(BaseModel):
    video_url: str
    profile_name: Optional[str] = None
    browser: Optional[str] = None


def sanitize_folder_name(text: str, video_id: str) -> str:
    clean = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", text or "")
    clean = re.sub(r"\s+", " ", clean).strip(" .")
    if len(clean) > 65:
        clean = clean[:65].rstrip(" .")
    if not clean:
        return f"video_{video_id}"
    return f"{clean}_{video_id}" if video_id and video_id not in clean else clean


def get_cookie_opts(browser: Optional[str]) -> dict:
    if browser and browser.strip().lower() not in ("", "none", "nenhum", "null"):
        return {"cookiesfrombrowser": (browser.strip().lower(),)}
    return {}


def normalize_profile_url(url: str) -> str:
    clean_url = url.strip()
    if ("youtube.com/@" in clean_url or "youtube.com/channel/" in clean_url) and not clean_url.rstrip("/").endswith(
        ("/shorts", "/videos", "/streams")
    ):
        clean_url = clean_url.rstrip("/") + "/shorts"
    return clean_url


@app.get("/")
def health_check():
    return {"status": "online", "output_dir": str(BASE_DIR)}


@app.post("/api/fetch-profile")
def fetch_profile(req: FetchProfileRequest):
    target_url = normalize_profile_url(req.url)
    ydl_opts = {
        "extract_flat": "in_playlist",
        "playlistend": max(1, min(req.limit, 100)),
        "quiet": True,
        "no_warnings": True,
        "ignoreerrors": True,
        **get_cookie_opts(req.browser),
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(target_url, download=False)

        if not info:
            raise HTTPException(status_code=400, detail="Não foi possível ler os dados deste perfil.")

        entries = info.get("entries") or [info]
        profile_name = info.get("uploader") or info.get("channel") or info.get("title") or "Perfil"
        videos = []

        for entry in entries:
            if not entry:
                continue
            vid_id = str(entry.get("id") or "")
            video_url = entry.get("webpage_url") or entry.get("url")
            if not video_url:
                continue

            thumb = entry.get("thumbnail")
            if not thumb and entry.get("thumbnails"):
                thumb = entry["thumbnails"][-1].get("url")

            title = entry.get("title") or entry.get("description") or f"Vídeo {vid_id}"
            videos.append(
                {
                    "id": vid_id,
                    "title": title,
                    "description": entry.get("description") or title,
                    "thumbnail": thumb or "",
                    "view_count": entry.get("view_count") or 0,
                    "url": video_url,
                }
            )

        return {"profile_name": profile_name, "videos": videos}

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erro ao buscar vídeos: {str(exc)}")


@app.post("/api/download")
def download_video(req: DownloadRequest):
    base_opts = {
        "quiet": True,
        "no_warnings": True,
        **get_cookie_opts(req.browser),
    }

    try:
        with yt_dlp.YoutubeDL(base_opts) as ydl:
            meta = ydl.extract_info(req.video_url, download=False)

        if not meta:
            raise HTTPException(status_code=400, detail="Não foi possível obter os metadados do vídeo.")

        vid_id = str(meta.get("id") or "clip")
        title = meta.get("title") or f"video_{vid_id}"
        description = meta.get("description") or title
        views = meta.get("view_count") or 0
        uploader = req.profile_name or meta.get("uploader") or meta.get("channel") or "Desconhecido"
        original_url = meta.get("webpage_url") or req.video_url

        folder_name = sanitize_folder_name(description.splitlines()[0] if description else title, vid_id)
        target_dir = BASE_DIR / folder_name
        target_dir.mkdir(parents=True, exist_ok=True)

        dl_opts = {
            **base_opts,
            "format": "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b",
            "merge_output_format": "mp4",
            "outtmpl": str(target_dir / "video.%(ext)s"),
            "overwrites": True,
        }

        with yt_dlp.YoutubeDL(dl_opts) as ydl:
            ydl.download([req.video_url])

        hashtags = list(dict.fromkeys(re.findall(r"#\w+", f"{title}\n{description}")))
        info_lines = [
            f"Título: {title}",
            f"Perfil: {uploader}",
            f"Visualizações: {views}",
            f"Link Original: {original_url}",
            f"Hashtags: {' '.join(hashtags) if hashtags else 'Nenhuma'}",
            "-" * 40,
            "Legenda Completa:",
            description,
        ]
        (target_dir / "info.txt").write_text("\n".join(info_lines), encoding="utf-8")

        return {
            "status": "success",
            "folder": str(target_dir),
            "title": title,
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erro ao baixar vídeo: {str(exc)}")