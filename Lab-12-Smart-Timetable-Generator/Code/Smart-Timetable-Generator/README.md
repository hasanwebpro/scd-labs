# Smart University Timetable Generator

A desktop application that makes a weekly university timetable, lets the user edit it and checks every change for conflicts. It is written in Python with Tkinter.

![Generated timetable](docs/screenshots/timetable.png)

## Features

- Add, update and remove courses, instructors, rooms and sections.
- Change the working days and time slots.
- Generate a weekly timetable with one click.
- View the timetable of all sections or of one section.
- Click a class to change its day, time, room or instructor. A change that makes a conflict is not accepted.
- Save the timetable in a JSON file and export it to a CSV file that opens in Excel.
- Ask an AI tool for a change. The application checks the answer before it can be applied.

## Setup

Install Python 3.9 or newer. Tkinter comes with Python on Windows, so nothing else is needed.

## How to run

Open this folder in the terminal and type:

```bash
python src/main.py
```

The application opens with the data of `data/sample_data.json`. Click **Generate Timetable**. To see the conflict messages, click **Open** and choose `data/conflict_data.json`.

## How to run the tests

```bash
python -m unittest discover -s tests -v
```

## Folders

| Folder | What is in it |
|---|---|
| `src` | The code. `main.py` starts the application. |
| `tests` | The unit tests. |
| `docs` | [Requirements](docs/requirements.md), [design](docs/design.md) and [AI note](docs/ai_note.md). |
| `data` | Sample data, and the same data with two conflicts. |

| File in `src` | Work |
|---|---|
| `course.py`, `instructor.py`, `classroom.py` | The main classes. |
| `university_data.py` | Keeps the data and checks the input. |
| `timetable.py` | Finds the conflicts. |
| `scheduler.py` | Generates the timetable. |
| `storage.py` | Saves, opens and exports. |
| `ai_assistant.py` | Makes the AI prompt and checks the AI answer. |
| `main.py`, `timetable_page.py`, `pages.py`, `ai_page.py` | The screens. |
