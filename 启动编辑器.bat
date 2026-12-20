@echo off
cd /d "%~dp0"
if "%1"=="--poll" goto poll
echo Starting the Humanoit editor. The first launch rebuilds the site and takes about a minute.
echo 正在启动 Humanoit 编辑器，首次启动要打包，约需一分钟。
if "%HUMANOIT_NO_BROWSER%"=="" start "" /b cmd /c "%~f0" --poll
npm run dev
exit /b %errorlevel%

:poll
set /a tries=0
:wait
timeout /t 3 >nul
set /a tries+=1
curl -s -o nul -m 2 http://127.0.0.1:5848/editor.html
if %errorlevel%==0 goto open
if %tries% geq 60 goto timeout
goto wait
:open
if "%HUMANOIT_NO_BROWSER%"=="" start "" http://localhost:5848/editor
echo 编辑器已就绪: http://localhost:5848/editor
exit /b 0
:timeout
echo 等待超时。若上面的窗口有报错，请先按提示处理再重试。
exit /b 1
