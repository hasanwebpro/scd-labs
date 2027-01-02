"""Saves and opens the data, and makes the CSV file."""
import csv
import io
import json
from dataclasses import asdict

from classroom import Classroom
from course import Course, Section
from instructor import Instructor
from time_slot import TimeSlot
from timetable import ScheduleEntry
from university import University


def instructor_to_dict(instructor):
    """Group the free times by day: {"Monday": ["09:00-10:00"]}."""
    available = {}
    for slot in instructor.available:
        available.setdefault(slot.day, []).append(slot.time)
    return {"instructor_id": instructor.instructor_id, "name": instructor.name,
            "courses": instructor.courses, "available": available}


def instructor_from_dict(item):
    slots = [TimeSlot.read(day, time)
             for day, times in item["available"].items() for time in times]
    return Instructor(item["instructor_id"], item["name"],
                      list(item["courses"]), slots)


def entry_to_dict(entry):
    return {"course_code": entry.course_code,
            "instructor_id": entry.instructor_id, "room_no": entry.room_no,
            "day": entry.slot.day, "time": entry.slot.time}


def entry_from_dict(item):
    return ScheduleEntry(item["course_code"], item["instructor_id"],
                         item["room_no"],
                         TimeSlot.read(item["day"], item["time"]))


def university_to_dict(university):
    return {
        "days": university.days,
        "times": university.times,
        "sections": [asdict(item) for item in university.sections.values()],
        "instructors": [instructor_to_dict(item)
                        for item in university.instructors.values()],
        "rooms": [asdict(item) for item in university.rooms.values()],
        "courses": [asdict(item) for item in university.courses.values()],
        "timetable": [entry_to_dict(entry)
                      for entry in university.timetable.entries],
    }


def save_file(path, university):
    with open(path, "w", encoding="utf-8") as file:
        json.dump(university_to_dict(university), file, indent=2)


def load_file(path):
    """Read a JSON file and return a University object."""
    try:
        with open(path, encoding="utf-8") as file:
            content = json.load(file)
        university = University()
        university.set_slots(content["days"], content["times"])
        for item in content["sections"]:
            university.save_section(Section(**item))
        for item in content["instructors"]:
            university.save_instructor(instructor_from_dict(item))
        for item in content["rooms"]:
            university.save_room(Classroom(**item))
        for item in content["courses"]:
            university.save_course(Course(**item))
        for item in content["timetable"]:
            university.timetable.add_entry(entry_from_dict(item))
    except (KeyError, TypeError, AttributeError, UnicodeDecodeError,
            json.JSONDecodeError) as error:
        raise ValueError("This is not a correct timetable file.") from error
    return university


def make_csv(university):
    """Return the timetable as CSV text that opens in Excel."""
    slots = university.all_slots()
    text = io.StringIO()
    writer = csv.writer(text)
    writer.writerow(["Day", "Time", "Course", "Title", "Instructor", "Room",
                     "Section"])
    for entry in sorted(university.timetable.entries,
                        key=lambda item: slots.index(item.slot)):
        course = university.courses[entry.course_code]
        writer.writerow([entry.slot.day, entry.slot.time, course.code,
                         course.title,
                         university.instructors[entry.instructor_id].name,
                         entry.room_no, course.section])
    return text.getvalue()
