@echo off
cd /d "%~dp0.."
node skills/aigei-video-ops/ops.mjs serve
if errorlevel 1 pause
