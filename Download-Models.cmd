@echo off
setlocal
cd /d "%~dp0"
call runtime-env.cmd
ollama pull nomic-embed-text || exit /b 1
ollama pull qwen3:4b-instruct || exit /b 1
ollama list

