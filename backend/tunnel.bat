@echo off
rem Gives the local API (start.bat, port 3000) a public https address through Cloudflare.
rem Run start.bat first, then this. The address changes every time this starts.
rem Close this window to turn the public address off.
cd /d "%~dp0"
if not exist tools\cloudflared.exe (
  echo Downloading cloudflared from Cloudflare's GitHub ...
  if not exist tools mkdir tools
  powershell -NoProfile -Command "Invoke-WebRequest -UseBasicParsing https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe -OutFile tools\cloudflared.exe" || (pause & exit /b 1)
)
echo.
echo Look below for a line with  https://....trycloudflare.com
echo Swagger for everyone:  that address + /docs
echo.
tools\cloudflared.exe tunnel --no-autoupdate --url http://localhost:3000
pause
