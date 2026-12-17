@echo off
rem Starts the Korzinka API on this computer: its own database + the server on port 3000.
rem Double-click to run. Close the window (or press Ctrl+C) to stop the server.
setlocal
cd /d "%~dp0"

set "PGBIN=C:\Program Files\PostgreSQL\18\bin"
set "PGDATA=%~dp0.localdb"
set "PGPORT=5433"

if not exist "%PGBIN%\pg_ctl.exe" (
  echo PostgreSQL 18 was not found in "%PGBIN%". Install it or change PGBIN in this file.
  pause & exit /b 1
)

if not exist "%PGDATA%\PG_VERSION" (
  echo [1/4] Creating the local database folder .localdb ...
  "%PGBIN%\initdb.exe" -D "%PGDATA%" -U postgres --auth=trust -E UTF8 --locale=C >nul || (echo initdb failed & pause & exit /b 1)
)

"%PGBIN%\pg_isready.exe" -h localhost -p %PGPORT% >nul 2>&1
if errorlevel 1 (
  echo [2/4] Starting the database on port %PGPORT% ...
  "%PGBIN%\pg_ctl.exe" -D "%PGDATA%" -o "-p %PGPORT% -c listen_addresses=localhost" -l "%PGDATA%\server.log" -w start >nul || (echo Database did not start, see .localdb\server.log & pause & exit /b 1)
)
"%PGBIN%\createdb.exe" -h localhost -p %PGPORT% -U postgres korzinka >nul 2>&1

if not exist node_modules (
  echo [3/4] Installing packages, first time only ...
  call npm install || (pause & exit /b 1)
)
echo [3/4] Building ...
call npm run build >nul || (echo Build failed & call npm run build & pause & exit /b 1)

for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do set "IP=%%a"
set "IP=%IP: =%"

echo.
echo [4/4] Korzinka API is starting
echo    On this computer:          http://localhost:3000/docs
echo    Others on the same Wi-Fi:  http://%IP%:3000/docs
echo    Admin login: see ADMIN_USERNAME / ADMIN_PASSWORD in .env
echo    Close this window to stop.
echo.
node dist\main.js
pause
