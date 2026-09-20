@echo off
chcp 65001 >nul

rem ===== Test build with Codex support enabled =====
set EXE_DIR=D:\Workspaces_Git\P4GitTool\P4GitTool.Electron\release\win-unpacked
set CONFIG_SRC=D:\work\p4git\p4git.yaml
set CONFIG_DST=%EXE_DIR%\workspaces\p4git.yaml
set P4GIT_ENABLE_CODEX=1

if not exist "%EXE_DIR%\workspaces" mkdir "%EXE_DIR%\workspaces"
copy /Y "%CONFIG_SRC%" "%CONFIG_DST%" >nul 2>&1

start "" "%EXE_DIR%\P4Git Tool.exe" --disable-gpu
