@echo off
setlocal
cd /d "%~dp0"
call runtime-env.cmd
set "CUDA_CACHE_PATH=%ROOT%\cache\cuda"
".runtime\whisper\Release\whisper-server.exe" -m ".runtime\whisper\large-v3-turbo.bin" --host 127.0.0.1 --port 8178 -l en -bs 4 -nf -sns


