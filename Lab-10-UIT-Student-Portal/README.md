# Lab 10: Project - UIT Student Portal

**Course:** CSE-301, Software Construction and Development (Fall 2026)  
**Student:** Syed Hassan Bukhari (23FA-040-SE)

A rebuild of the UIT University student portal, made with React, Express, Node.js and MySQL. It uses made-up demo data.

The project was built in its own repository, [uit-student-portal](https://github.com/hasanwebpro/uit-student-portal), and is copied here for the lab.

**Gen-AI tool used:** Claude Code

## What it has

- Sign in, dashboard, courses, attendance, timetable, results, transcript, fees and course registration.
- Two themes: **Classic**, which looks like the original portal, and **Sunlight**, a light theme with larger text and stronger contrast.

## How it is organised (MVC)

| Part | Job | Folder |
|---|---|---|
| Model | the data and the rules | `server/models`, `server/services` |
| View | the pages the student sees | `client/src/views` |
| Controller | receives a request and sends the answer | `server/controllers` |

## How to run

You need Node.js 20 or newer. On Windows, open the `Code/uit-student-portal` folder and double-click **`Start UIT Portal.bat`**. If MySQL is not installed, choose **Preview mode**, which shows the pages with sample data and saves nothing.

Demo sign-in: `23FA-001-SE` with password `Portal@2026`.

The full details are in the [project README](Code/uit-student-portal/README.md).

> Running the project creates `node_modules`, `client/dist` and sometimes `.env`, which holds the database password. Do not commit these.

## Files

- `Lab-Manual.pdf`: the lab manual.
- `Lab-Manual.docx`: the Word version of the manual.
- `Code/uit-student-portal/`: the complete project code.
