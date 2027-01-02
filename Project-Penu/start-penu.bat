@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Penu
rem ===========================================================================
rem  Penu: double-click this file to install everything and open the shop.
rem  It works on 64-bit Windows 10 and 11, without administrator rights.
rem  Everything it downloads stays inside this folder:
rem    .tools         Node.js and the MySQL database server
rem    node_modules   the packages Penu is built with
rem    .mysql         the database
rem
rem    start-penu.bat          prepare this PC if needed, then run Penu
rem    start-penu.bat setup    only prepare, do not run
rem    start-penu.bat reset    load fresh demo data, then run
rem    start-penu.bat stop     stop Penu and its database
rem    start-penu.bat pack     make Penu-offline.zip for a PC without internet
rem    start-penu.bat repair   download everything again (keeps the database)
rem ===========================================================================

pushd "%~dp0" 2>nul
if errorlevel 1 goto :no_folder
if not exist "launcher\start.mjs" goto :not_unzipped
if not exist "package.json" goto :not_unzipped

set "NODE_NAME=node-v26.15.1-win-x64"
set "NODE_URL=https://nodejs.org/dist/v26.15.1/%NODE_NAME%.zip"
set "NODE_SHA=d2547f11d5f9b9d227c73ae32ce7c47ea9acfdf1fe77421268909c5e0c37de1e"
set "NODE=.tools\node\node.exe"
set "SYS=%SystemRoot%\System32"
rem School networks often use their own certificates and a proxy: let Node use the ones Windows knows.
set "NODE_USE_SYSTEM_CA=1"
set "NODE_USE_ENV_PROXY=1"

set "COMMAND=%~1"
if "%COMMAND%"=="" set "COMMAND=run"
if /i not "%COMMAND%"=="repair" goto :find_node
echo  Removing the downloaded tools and packages. The database stays.
if exist "%NODE%" "%NODE%" launcher\start.mjs stop
if exist ".tools" rmdir /s /q ".tools"
if exist "node_modules" rmdir /s /q "node_modules"
set "COMMAND=run"

:find_node
"%NODE%" -e "" >nul 2>nul
if not errorlevel 1 goto :start
if exist "%NODE%" goto :try_installed_node

echo.
echo   Downloading Node.js, about 40 MB, only the first time...
if not exist ".tools\downloads" mkdir ".tools\downloads" 2>nul
if not exist ".tools\downloads" goto :read_only
set "ZIP=.tools\downloads\node.zip"
if exist "%SYS%\curl.exe" "%SYS%\curl.exe" -L --fail --retry 3 --connect-timeout 20 --ssl-revoke-best-effort -# -o "%ZIP%" "%NODE_URL%"
if not exist "%ZIP%" powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=3072; Invoke-WebRequest -UseBasicParsing $env:NODE_URL -OutFile $env:ZIP"
if not exist "%ZIP%" goto :no_download
"%SYS%\certutil.exe" -hashfile "%ZIP%" SHA256 | "%SYS%\findstr.exe" /i "%NODE_SHA%" >nul
if errorlevel 1 goto :damaged
echo   Unpacking Node.js...
if exist "%SYS%\tar.exe" "%SYS%\tar.exe" -xf "%ZIP%" -C ".tools"
if not exist ".tools\%NODE_NAME%\node.exe" powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Force -Path $env:ZIP -DestinationPath .tools"
if not exist ".tools\%NODE_NAME%\node.exe" goto :damaged
move ".tools\%NODE_NAME%" ".tools\node" >nul
rmdir /s /q ".tools\downloads"
"%NODE%" -e "" >nul 2>nul
if not errorlevel 1 goto :start

:try_installed_node
rem Some PCs only allow installed programs. Use their Node.js if it is new enough.
set "NODE=node"
node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto :blocked

:start
"%NODE%" launcher\start.mjs %COMMAND%
if errorlevel 1 goto :failed
if /i "%COMMAND%"=="run" goto :finished
if /i "%COMMAND%"=="reset" goto :finished
echo.
if not defined PENU_NO_PAUSE pause
:finished
popd
exit /b 0

:no_folder
echo   [X] Windows cannot open this folder: "%~dp0"
goto :failed
:not_unzipped
echo.
echo   [X] The rest of Penu is not here.
echo       If you opened this file inside the zip: close it, right-click the zip,
echo       choose "Extract All", then open the new folder and start again.
goto :failed
:read_only
echo   [X] Windows cannot write to this folder. Copy the Penu folder to Documents or the Desktop.
goto :failed
:no_download
echo   [X] Node.js could not be downloaded. Check the internet connection.
echo       If this network blocks downloads, run "start-penu.bat pack" on another PC
echo       and copy the Penu-offline.zip it makes to this one.
goto :failed
:damaged
if exist ".tools\downloads" rmdir /s /q ".tools\downloads"
echo   [X] The Node.js download is damaged. Please start again.
goto :failed
:blocked
echo   [X] This PC does not allow the downloaded Node.js to run, and has no Node.js 22 or newer.
echo       Ask the administrator to allow programs in this folder, or use another PC.
goto :failed
:failed
echo.
echo   Penu did not start. Read the message above, then double-click start-penu.bat again.
echo.
if not defined PENU_NO_PAUSE pause
exit /b 1
