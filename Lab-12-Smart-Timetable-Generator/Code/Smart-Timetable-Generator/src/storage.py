"""Saves, loads and exports the timetable."""

import csv
import json
from dataclasses import asdict

from classroom import Classroom
from course import Course, Section
from instructor import Instructor
from timetable import ClassEntry, Timetable
from university_data import UniversityData


def save_file(path, data, timetable):
    """Save everything in a JSON file, only if there is no conflict."""
    if timetable.classes and timetable.find_conflicts(data):
        raise ValueError("The timetable has conflicts, so it was not saved.")
    content = {
        "days": data.days,
        "slots": data.slots,
        "sections": [asdict(item) for item in data.sections.values()],
        "instructors": [asdict(item) for item in data.instructors.values()],
        "rooms": [asdict(item) for item in data.rooms.values()],
        "courses": [asdict(item) for item in data.courses.values()],
        "timetable": [asdict(item) for item in timetable.classes],
    }
    with open(path, "w", encoding="utf-8") as file:
        json.dump(content, file, indent=2)


def load_file(path):
    """Read a JSON file and return the data and the timetable."""
    try:
        with open(path, encoding="utf-8") as file:
            content = json.load(file)
        data = UniversityData()
        data.set_slots(content["days"], content["slots"])
        for item in content["sections"]:
            data.save_section(Section(**item))
        for item in content["instructors"]:
            data.save_instructor(Instructor(**item))
        for item in content["rooms"]:
            data.save_room(Classroom(**item))
        for item in content["courses"]:
            data.save_course(Course(**item))
        classes = [ClassEntry(**item) for item in content["timetable"]]
    except (
        KeyError,
        TypeError,
        AttributeError,
        json.JSONDecodeError,
    ) as error:
        raise ValueError("This is not a correct timetable file.") from error
    return data, Timetable(classes)


def export_csv(path, data, timetable):
    """Export the timetable to a CSV file that opens in Excel."""
    if timetable.find_conflicts(data):
        raise ValueError(
            "The timetable has conflicts, so it was not exported."
        )
    ordered = sorted(
        timetable.classes,
        key=lambda entry: (
            data.days.index(entry.day),
            data.slots.index(entry.slot),
        ),
    )
    with open(path, "w", newline="", encoding="utf-8-sig") as file:
        writer = csv.writer(file)
        writer.writerow(
            ["Day", "Time", "Course", "Title", "Instructor", "Room", "Section"]
        )
        for entry in ordered:
            course = data.courses[entry.course_code]
            writer.writerow(
                [
                    entry.day,
                    entry.slot,
                    course.code,
                    course.title,
                    data.instructors[entry.instructor_id].name,
                    entry.room_no,
                    course.section,
                ]
            )
