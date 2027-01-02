# Smart University Timetable Generator

A web application that makes a weekly university timetable, lets the coordinator edit it and checks every change for conflicts. The work is done in Python and the pages are made with HTML, CSS and JavaScript. It runs on your own computer and needs no internet.

![Generated timetable](docs/screenshots/timetable.png)

## Features

- Add, update and remove courses, instructors, rooms and sections.
- Change the working days and time slots.
- Generate a weekly timetable with one click.
- Drag a class to another place. The free places become green.
- Click a class to change its day, time, room or instructor. A change that makes a conflict is not accepted, and the reasons are shown.
- View the timetable of all sections or of one section.
- View as an instructor or a student to see only that schedule.
- Save and open timetables, and export them to CSV or PDF.
- Ask an AI tool for a change. The application checks the answer before it can be applied.

![Free places while a class is dragged](docs/screenshots/drag_and_drop.png)

## Setup

Install Python 3.9 or newer. Nothing else is needed.

## How to run

Open this folder in the terminal and type:

```bash
python src/main.py
```

The application opens in the browser at `http://127.0.0.1:8000` with the sample data. Click **Generate**. To see the conflict messages, click **Open** and choose `conflict_data`. Press Ctrl + C in the terminal to stop the application.

## How to run the tests

```bash
python -m unittest discover -s tests -v
```

## Folders

| Folder | What is in it |
|---|---|
| `src` | The Python code. `main.py` starts the application. |
| `web` | The pages of the application. |
| `tests` | The unit tests. |
| `docs` | [Requirements](docs/requirements.md), [design](docs/design.md) and [AI note](docs/ai_note.md). |
| `data` | Sample data, and the same data with two conflicts. |

| File in `src` | Work |
|---|---|
| `course.py`, `instructor.py`, `classroom.py`, `time_slot.py`, `timetable.py`, `university.py` | The entity classes. |
| `conflict_checker.py` | Checks the scheduling constraints. |
| `scheduler.py` | Generates the timetable. |
| `controllers.py` | Connects the pages with the classes. |
| `ai_assistant.py` | Makes the AI prompt and checks the AI answer. |
| `storage.py` | Saves, opens and exports. |
| `main.py` | Starts the application and answers the pages. |
