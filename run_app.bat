@echo off
set "PATH=C:\Users\wjunior01\AppData\Local\CoreSheetTools\node;%PATH%"
echo Installing dependencies...
call npm install --no-audit --no-fund
if %ERRORLEVEL% NEQ 0 (
    echo Retrying with --force / --ignore-scripts if needed...
    call npm install --ignore-scripts
)
echo Starting dev server...
call npm run dev
