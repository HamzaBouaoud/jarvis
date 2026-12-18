@echo off
setlocal
cd /d "%~dp0"
call runtime-env.cmd
call Start-Postgres.cmd || exit /b 1
curl.exe -fs http://127.0.0.1:11434/api/tags >nul || start "JARVIS Ollama" /min ollama serve
curl.exe -fs http://127.0.0.1:5678/healthz >nul || start "JARVIS n8n" /min cmd.exe /c n8n start
curl.exe -fs http://127.0.0.1:8178/ >nul || start "JARVIS Whisper" /min cmd.exe /c Start-Whisper.cmd
set "PORT=3005"
curl.exe -fs http://127.0.0.1:3005/mode >nul || call npm.cmd start




