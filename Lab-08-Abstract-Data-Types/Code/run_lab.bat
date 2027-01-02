@echo off
rem Runs the tasks of this lab one by one.
cd /d "%~dp0"
color F0
set PYTHONDONTWRITEBYTECODE=1
set PY=python
where python >nul 2>nul || set PY=py

cls
echo Lab 8 - Task 1
echo ^> python task1.py
echo.
%PY% task1.py
echo.
echo Press any key to continue.
pause >nul

cls
echo Lab 8 - Task 2
echo ^> python task2.py
echo.
%PY% task2.py
echo.
echo Press any key to continue.
pause >nul

cls
echo Lab 8 - Task 2 (Part 2)
echo ^> python task3.py
echo.
%PY% task3.py
echo.
echo Press any key to continue.
pause >nul

echo All tasks are finished.
pause
