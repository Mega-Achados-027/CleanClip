import re
from pathlib import Path
from typing import Optional
import yt_dlp
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI()

# Libera o frontend (AI Studio / localhost) para conversar com este servidor
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Salva direto na pasta onde o main.py está localizado
BASE_DIR = Path(__file__).parent


class ProfileRequest(BaseModel):
    url: str
    limit: int = 20
    browser: Optional[str] = None  # Ex: "chrome", "edge", "firefox" (útil para Instagram)


class DownloadRequest(BaseModel):
    video_url: str
    profile_name: str = "Perfil"
    browser: Optional[str] = None


def limpar_nome_pasta(texto: str, video_id: str) -> str:
    """Remove caracteres proibidos no Windows e limita o tamanho do nome."""
    if not texto:
        texto = "Sem_Titulo"
    # Remove quebras de linha e caracteres inválidos no Windows
    limpo = re.sub(r'[\\/*?:"<>|\r\n]+', "", texto)
    limpo = re.sub(r"\s+", " ", limpo).strip()
    # Limita a 60 caracteres para evitar erro de caminho muito longo
    limpo = limpo[:60].strip(" .")
    if not limpo:
        limpo = "Video"
    return f"{limpo}_{video_id}"


def extrair_hashtags(texto: str) -> list[str]:
    if not texto:
        return []
    return re.findall(r"#\w+", texto)


@app.post("/api/fetch-profile")
def fetch_profile(req: ProfileRequest):
    ydl_opts = {
        "extract_flat": "in_playlist",
        "playlistend": req.limit,
        "quiet": True,
        "no_warnings": True,
    }
    if req.browser:
        ydl_opts["cookiesfrombrowser"] = (req.browser,)

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(req.url, download=False)

        entries = info.get("entries", [])
        profile_name = info.get("uploader") or info.get("channel") or info.get("title") or "Perfil"
        videos = []

        for entry in entries:
            if not entry:
                continue
            video_url = entry.get("url") or entry.get("webpage_url")
            # Pega a melhor thumbnail disponível
            thumb = entry.get("thumbnail")
            if not thumb and entry.get("thumbnails"):
                thumb = entry["thumbnails"][-1].get("url")

            videos.append({
                "id": entry.get("id", ""),
                "title": entry.get("title") or entry.get("description") or "Sem título",
                "thumbnail": thumb or "",
                "views": entry.get("view_count") or 0,
                "url": video_url,
            })

        return {"profile_name": profile_name, "videos": videos}

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Erro ao buscar perfil: {str(e)}")


@app.post("/api/download")
def download_video(req: DownloadRequest):
    # Primeiro busca os metadados completos do vídeo (legenda completa, ID, etc.)
    meta_opts = {"quiet": True, "no_warnings": True}
    if req.browser:
        meta_opts["cookiesfrombrowser"] = (req.browser,)

    try:
        with yt_dlp.YoutubeDL(meta_opts) as ydl:
            info = ydl.extract_info(req.video_url, download=False)

        video_id = info.get("id", "0000")
        titulo = info.get("title") or ""
        legenda = info.get("description") or titulo
        views = info.get("view_count") or 0

        # Cria a pasta do vídeo direto dentro da pasta atual
        nome_pasta_video = limpar_nome_pasta(legenda or titulo, video_id)
        destino = BASE_DIR / nome_pasta_video
        destino.mkdir(parents=True, exist_ok=True)

        # Baixa o vídeo em MP4 (sem marca d'água por padrão no yt-dlp)
        dl_opts = {
            "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
            "merge_output_format": "mp4",
            "outtmpl": str(destino / "video.%(ext)s"),
            "quiet": True,
            "no_warnings": True,
        }
        if req.browser:
            dl_opts["cookiesfrombrowser"] = (req.browser,)

        with yt_dlp.YoutubeDL(dl_opts) as ydl:
            ydl.download([req.video_url])

        # Extrai hashtags e gera o info.txt
        hashtags = extrair_hashtags(f"{titulo} {legenda}")
        hashtags_str = " ".join(dict.fromkeys(hashtags)) if hashtags else "Nenhuma"

        conteudo_txt = (
            f"TÍTULO:\n{titulo}\n\n"
            f"LEGENDA:\n{legenda}\n\n"
            f"HASHTAGS:\n{hashtags_str}\n\n"
            f"VISUALIZAÇÕES: {views}\n"
            f"LINK ORIGINAL: {req.video_url}\n"
        )
        (destino / "info.txt").write_text(conteudo_txt, encoding="utf-8")

        return {
            "status": "ok",
            "folder": str(destino),
            "message": "Vídeo e info.txt salvos com sucesso!",
        }

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Erro ao baixar vídeo: {str(e)}")