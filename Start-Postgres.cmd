@echo off
setlocal
cd /d "%~dp0"
call runtime-env.cmd
set "PGCTL=%ROOT%\pg\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe"
set "PGDIR=%ROOT%\pg\private"
"%PGCTL%" -D "%PGDIR%\data" status >nul 2>&1 && exit /b 0
"%PGCTL%" -D "%PGDIR%\data" -l "%PGDIR%\postgres.log" -w start
exit /b %errorlevel%
