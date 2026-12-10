@echo off
chcp 65001 > nul
set "APP_NAME=CleanClip"
title %APP_NAME%
cd /d "%~dp0"

if not exist "main.py" (
    echo [ERRO] Arquivo main.py nao encontrado nesta pasta!
    pause
    exit /b
)

echo [1/4] Iniciando servidor Python em segundo plano...
start "Servidor - %APP_NAME%" /min cmd /k "py -m uvicorn main:app --reload --port 8000"

if not exist "package.json" (
    for /d %%D in (*) do (
        if exist "%%D\package.json" (
            cd /d "%%D"
            goto :encontrado
        )
    )
    echo [ERRO] Pasta do projeto nao encontrada! Clone o repositorio do GitHub aqui dentro.
    pause
    exit /b
)

:encontrado
if exist ".git" (
    echo [2/4] Buscando atualizacoes no GitHub...
    git pull
)

if not exist "node_modules\.bin\vite.cmd" (
    echo Instalando dependencias pela primeira vez...
    call npm install --legacy-peer-deps
)

echo [3/4] Abrindo o navegador em http://localhost:3000 ...
start "" cmd /c "timeout /t 3 /nobreak > nul & start http://localhost:3000"

echo [4/4] Iniciando a interface...
call npm run dev
pause