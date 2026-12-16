@echo off
rem Launcher: opens site\index.html in an app window (Edge, then Chrome, then the default browser).
rem Keep this file next to the "site" folder. Do not run it from inside a zip: extract first.
setlocal DisableDelayedExpansion
set "PAGE=%~dp0site\index.html"
if not exist "%PAGE%" goto nofile
rem A "#" in the folder name breaks the file URL. Pass the plain path to the browser instead.
set PAGE | findstr /l /c:"#" >nul
if not errorlevel 1 goto plain
set "URL=file:///%PAGE:\=/%"
if /i "%~1"=="test" goto test

set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto runedge
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto runedge
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" goto runchrome
set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" goto runchrome
set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" goto runchrome
goto rundefault

:runedge
start "" "%EDGE%" --app="%URL%"
set "SC_EXE=%EDGE%"
goto shortcut

:runchrome
start "" "%CHROME%" --app="%URL%"
set "SC_EXE=%CHROME%"
goto shortcut

:rundefault
start "" "%PAGE%"
exit /b 0

:plain
if /i "%~1"=="test" goto plaintest
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto plainedge
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE%" goto plainedge
goto rundefault

:plainedge
start "" "%EDGE%" "%PAGE%"
set "SC_EXE=%EDGE%"
set "SC_URL=%PAGE%"
set "SC_PLAIN=1"
goto shortcut

:plaintest
echo "%PAGE%"
exit /b 0

:test
echo "%URL%"
exit /b 0

:shortcut
rem Create (or update) the Start menu and desktop shortcuts with the app icon. Never stops the app from starting.
rem The shortcut name is Japanese, so PowerShell builds it from character codes (this file must stay ASCII).
if not defined SC_URL set "SC_URL=%URL%"
set "SC_ICON=%~dp0site\icon.ico"
set "SC_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$q=[char]34; $n=(-join [char[]](0x5c31,0x8077,0x9078,0x8003,0x7d71,0x5408,0x7ba1,0x7406))+'2.lnk'; $w=New-Object -ComObject WScript.Shell; $a=if($env:SC_PLAIN){$q+$env:SC_URL+$q}else{'--app='+$q+$env:SC_URL+$q}; $i=$env:SC_ICON+',0'; foreach($f in @([Environment]::GetFolderPath('Programs'),[Environment]::GetFolderPath('Desktop'))){ $p=Join-Path $f $n; $s=$w.CreateShortcut($p); if($s.TargetPath -ne $env:SC_EXE -or $s.Arguments -ne $a -or $s.IconLocation -ne $i){ $s.TargetPath=$env:SC_EXE; $s.Arguments=$a; $s.IconLocation=$i; $s.WorkingDirectory=$env:SC_DIR; $s.Save() } }" >nul 2>&1
exit /b 0

:nofile
echo.
echo site\index.html was not found.
echo Extract the whole zip first, and keep this file next to the "site" folder.
echo Looked for: "%PAGE%"
echo.
pause
exit /b 1
