@echo off
rem Stops the local database that start.bat started. Your data stays in .localdb.
"C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "%~dp0.localdb" stop
pause
