# 🎬 CleanClip

A local desktop web application to browse, filter, and download vertical videos (9:16) from **TikTok**, **Instagram Reels**, and **YouTube Shorts** without watermarks, automatically organizing downloaded media and metadata into folders on your computer.

---

## ✨ Features

- **Profile Grid & Metrics:** Displays 9:16 video cover thumbnails alongside formatted view counts (`K` / `M`) for any public profile.
- **Search, Sorting & Quick Preview:** Filter loaded clips by keyword in the title/caption, sort by *Most Recent*, *Most Viewed*, or *Least Viewed*, and open any original video directly in a new browser tab.
- **Single or Batch Queue Downloads:** Download clips individually or select multiple videos for sequential downloading with a live progress bar and queue cancellation.
- **Automatic Local Folder Organization:** Creates a dedicated, Windows-safe folder named after each video's caption/title and ID, containing:
  - `video.mp4` — Highest available quality video stream merged with audio, free of watermarks.
  - `info.txt` — Structured text file containing the video title, full caption, extracted `#hashtags`, view count, and original source URL.
- **Browser Cookie Authentication:** Reads local session cookies from **Chrome**, **Edge**, or **Firefox** via `yt-dlp` to bypass Instagram login walls without third-party APIs.
- **One-Click Auto-Updating Launcher:** Includes a Windows `.bat` launcher that starts the Python backend minimized, pulls the latest frontend updates from GitHub (`git pull`), and opens the app in your browser automatically.

---

## 📂 Folder Structure

When configured locally, your working directory is organized as follows:

```text
Your_Working_Folder/
├── main.py                         # FastAPI + yt-dlp local backend server
├── Iniciar_CleanClip.bat           # One-click launcher (backend + git pull + frontend)
├── CleanClip/                      # Cloned React frontend repository
└── Video_Caption_Title_738291/     # Auto-generated folder per downloaded video
    ├── video.mp4                   # Clean MP4 video file
    └── info.txt                    # Extracted metadata & hashtags
```

---

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS (runs locally on `http://localhost:3000`)
- **Backend:** Python, FastAPI, Uvicorn, `yt-dlp` (runs locally on `http://localhost:8000`)
- **Media Processing:** FFmpeg (merges best video and audio streams into `.mp4`)

---

## 📋 Prerequisites (Windows)

Make sure the following tools are installed on your machine (you can install them via Windows PowerShell using `winget`):

```bash
winget install Python.Python.3.12
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
winget install Git.Git
```

*(Restart your terminal after installation so Windows updates the system `PATH`.)*

---

## 🚀 Installation & Quick Start

1. **Install Python backend dependencies:**
   ```bash
   py -m pip install fastapi uvicorn yt-dlp
   ```

2. **Clone this repository inside your working folder (alongside `main.py` and `Iniciar_CleanClip.bat`):**
   ```bash
   git clone [https://github.com/Mega-Achados-027/CleanClip.git](https://github.com/Mega-Achados-027/CleanClip.git)
   ```

3. **Run the application:**
   - **Automatic (Recommended):** Double-click **`Iniciar_CleanClip.bat`**. On the first run, it will automatically install Node packages (`npm install --legacy-peer-deps`), start the Python backend minimized, and open `http://localhost:3000`.
   - **Manual:**
     - Terminal 1 (Backend): `py -m uvicorn main:app --reload --port 8000`
     - Terminal 2 (Frontend inside `CleanClip/`): `npm install --legacy-peer-deps && npm run dev`

---

## 🔌 Local API Endpoints

The frontend communicates with the local FastAPI server on port `8000`:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/fetch-profile` | Fetches profile name, video thumbnails, view counts, and URLs (`{ url, limit, browser }`). |
| `POST` | `/api/download` | Downloads the watermark-free `.mp4`, creates the video folder, and writes `info.txt` (`{ video_url, profile_name, browser }`). |

---

## 🔧 Troubleshooting & Maintenance

- **Instagram requires login / fails to fetch:** Select your active browser (`Chrome`, `Edge`, or `Firefox`) in the **Browser Cookies** dropdown before clicking **Buscar Vídeos** (make sure you are logged into Instagram on that browser).
- **Downloads start failing after platform updates:** TikTok, Instagram, and YouTube frequently update their web players. Update `yt-dlp` to the latest release by running:
  ```bash
  py -m pip install -U yt-dlp
  ```
