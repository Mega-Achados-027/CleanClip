import os
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Optional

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


def _parse_int_views(value: Any) -> int:
    """Converte inteiros, floats ou strings compactas (ex: '12.4K', '1,2 mi') para int."""
    if value is None or isinstance(value, bool):
        return 0
    if isinstance(value, (int, float)):
        return max(0, int(value))
    if isinstance(value, str):
        text = value.strip().lower()
        if not text:
            return 0
        compact_match = re.match(r"^([\d.,]+)\s*(k|mil|m|mi|b|bi)\b", text)
        if compact_match:
            num_str = compact_match.group(1).replace(",", ".")
            suffix = compact_match.group(2)
            try:
                base = float(num_str)
                mult = 1
                if suffix in ("k", "mil"):
                    mult = 1_000
                elif suffix in ("m", "mi"):
                    mult = 1_000_000
                elif suffix in ("b", "bi"):
                    mult = 1_000_000_000
                return max(0, int(round(base * mult)))
            except ValueError:
                return 0
        digits_only = re.sub(r"[^\d]", "", text)
        if digits_only:
            try:
                return max(0, int(digits_only))
            except ValueError:
                return 0
    return 0


def extract_view_count(entry: Optional[dict]) -> int:
    """Extrai o número inteiro de visualizações buscando view_count e campos alternativos."""
    if not isinstance(entry, dict):
        return 0

    direct_keys = (
        "view_count",
        "play_count",
        "views",
        "playCount",
        "viewCount",
        "video_view_count",
        "video_play_count",
    )
    for key in direct_keys:
        parsed = _parse_int_views(entry.get(key))
        if parsed > 0:
            return parsed

    nested_containers = ("statistics", "stats", "statsV2", "video_info")
    nested_keys = ("playCount", "play_count", "viewCount", "view_count", "views")
    for container_key in nested_containers:
        container = entry.get(container_key)
        if isinstance(container, dict):
            for key in nested_keys:
                parsed = _parse_int_views(container.get(key))
                if parsed > 0:
                    return parsed

    return 0


def _extract_thumbnail(entry: dict) -> str:
    thumb = entry.get("thumbnail")
    if thumb:
        return str(thumb)
    thumbs = entry.get("thumbnails")
    if isinstance(thumbs, list) and thumbs:
        for item in reversed(thumbs):
            if isinstance(item, dict) and item.get("url"):
                return str(item["url"])
    return ""


def _resolve_video_url(entry: dict, target_url: str) -> Optional[str]:
    video_url = entry.get("webpage_url") or entry.get("url")
    if isinstance(video_url, str) and video_url.startswith(("http://", "https://")):
        return video_url

    vid_id = str(entry.get("id") or "")
    ie_key = str(entry.get("ie_key") or "").lower()
    if vid_id and ("youtube" in target_url.lower() or "youtube" in ie_key):
        if "/shorts" in target_url.lower():
            return f"https://www.youtube.com/shorts/{vid_id}"
        return f"https://www.youtube.com/watch?v={vid_id}"

    return str(video_url) if video_url else None


def _enrich_video_metadata(video: dict, browser: Optional[str]) -> dict:
    """Fallback com extract_flat=False para preencher view_count real quando vier zerado."""
    detail_opts = {
        "extract_flat": False,
        "quiet": True,
        "no_warnings": True,
        "ignoreerrors": True,
        "skip_download": True,
        "socket_timeout": 15,
        **get_cookie_opts(browser),
    }
    try:
        with yt_dlp.YoutubeDL(detail_opts) as ydl:
            full_info = ydl.extract_info(video["url"], download=False)
        if isinstance(full_info, dict):
            real_views = extract_view_count(full_info)
            if real_views > 0:
                video["view_count"] = int(real_views)
            if not video.get("thumbnail"):
                video["thumbnail"] = _extract_thumbnail(full_info)
            full_desc = full_info.get("description")
            if full_desc and (not video.get("description") or video["description"] == video.get("title")):
                video["description"] = full_desc
            full_title = full_info.get("title")
            if full_title and (not video.get("title") or video["title"].startswith("Vídeo ")):
                video["title"] = full_title
    except Exception:
        pass
    return video


@app.get("/")
def health_check():
    return {"status": "online", "output_dir": str(BASE_DIR)}


@app.post("/api/fetch-profile")
def fetch_profile(req: FetchProfileRequest):
    target_url = normalize_profile_url(req.url)
    max_limit = max(1, min(req.limit, 100))

    ydl_opts = {
        "extract_flat": "in_playlist",
        "playlistend": max_limit,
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

        raw_entries = info.get("entries")
        entries = list(raw_entries) if raw_entries is not None else [info]
        profile_name = info.get("uploader") or info.get("channel") or info.get("title") or "Perfil"
        videos = []

        for idx, entry in enumerate(entries):
            if len(videos) >= max_limit:
                break
            if not entry:
                continue

            video_url = _resolve_video_url(entry, target_url)
            if not video_url:
                continue

            vid_id = str(entry.get("id") or f"clip_{idx + 1}")
            thumb = _extract_thumbnail(entry)
            title = entry.get("title") or entry.get("description") or f"Vídeo {vid_id}"
            view_count = extract_view_count(entry)

            videos.append(
                {
                    "id": vid_id,
                    "title": title,
                    "description": entry.get("description") or title,
                    "thumbnail": thumb,
                    "view_count": int(view_count),
                    "url": video_url,
                }
            )

        # Fallback paralelo: enriquece metadados completos apenas para vídeos cujo view_count veio 0
        indices_missing_views = [i for i, v in enumerate(videos) if v["view_count"] <= 0]
        if indices_missing_views:
            max_workers = min(6, len(indices_missing_views))
            with ThreadPoolExecutor(max_workers=max_workers) as executor:
                future_to_idx = {
                    executor.submit(_enrich_video_metadata, dict(videos[i]), req.browser): i
                    for i in indices_missing_views
                }
                for future in as_completed(future_to_idx):
                    idx = future_to_idx[future]
                    try:
                        enriched = future.result()
                        enriched["view_count"] = int(enriched.get("view_count") or 0)
                        videos[idx] = enriched
                    except Exception:
                        pass

        # Garante view_count sempre inteiro no JSON de resposta
        for v in videos:
            v["view_count"] = int(v.get("view_count") or 0)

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
        views = extract_view_count(meta)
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