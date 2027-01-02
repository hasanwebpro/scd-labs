@echo off
rem Runs the tasks of this lab one by one.
cd /d "%~dp0"
color F0
set PYTHONDONTWRITEBYTECODE=1
set PY=python
where python >nul 2>nul || set PY=py

cls
echo Lab 9 - Task 1
echo ^> python test_task1.py
echo.
%PY% test_task1.py
echo.
echo Press any key to continue.
pause >nul

cls
echo Lab 9 - Task 2
echo ^> python test_task2.py
echo.
%PY% test_task2.py
echo.
echo Press any key to continue.
pause >nul

cls
echo Lab 9 - Task 3
echo ^> python test_task3.py
echo.
%PY% test_task3.py
echo.
echo Press any key to continue.
pause >nul

cls
echo Lab 9 - Task 4
echo ^> python test_task4.py
echo.
%PY% test_task4.py
echo.
echo Press any key to continue.
pause >nul

echo All tasks are finished.
pause
