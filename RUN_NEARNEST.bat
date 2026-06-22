@echo off
setlocal

set "ROOT=%~dp0"

echo Stopping stale NearNest processes on ports 3000 and 5000...
for %%P in (3000 5000) do (
  for /f "tokens=5" %%I in ('netstat -ano ^| findstr :%%P ^| findstr LISTENING') do (
    taskkill /F /PID %%I >nul 2>nul
  )
)

echo Ensuring NearNest backend dependencies are installed...
if not exist "%ROOT%node_modules" (
  pushd "%ROOT%"
  call npm.cmd install
  if errorlevel 1 (
    echo Backend dependency install failed.
    popd
    pause
    exit /b 1
  )
  popd
)

echo Ensuring NearNest frontend dependencies are installed...
if not exist "%ROOT%frontend\node_modules" (
  pushd "%ROOT%frontend"
  call npm.cmd install
  if errorlevel 1 (
    echo Frontend dependency install failed.
    popd
    pause
    exit /b 1
  )
  popd
)

echo Synchronizing database schema...
pushd "%ROOT%"
call npx.cmd prisma db push --accept-data-loss
if errorlevel 1 (
  echo Database synchronization failed.
  popd
  pause
  exit /b 1
)

echo Generating Prisma client for backend...
call npx.cmd prisma generate
if errorlevel 1 (
  echo Prisma client generation failed.
  popd
  pause
  exit /b 1
)
popd

echo Starting NearNest backend...
start "NearNest Backend" cmd /k "cd /d "%ROOT%" && npm.cmd run dev"

echo Resetting frontend build cache...
if exist "%ROOT%frontend\.next" rmdir /s /q "%ROOT%frontend\.next"

echo Starting NearNest frontend... 
start "NearNest Frontend" cmd /k "cd /d "%ROOT%frontend" && npm.cmd run dev"

echo Waiting for frontend to boot...
timeout /t 4 /nobreak >nul

echo Opening browser...
cmd /c start "" "http://localhost:3000"

echo NearNest launch sequence complete.
endlocal
