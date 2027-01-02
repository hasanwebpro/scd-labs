"""DataController and TimetableController. The web pages call them."""
import re
from pathlib import Path

import storage
from classroom import Classroom
from course import Course, Section
from scheduler import Scheduler
from timetable import ScheduleEntry
from time_slot import TimeSlot

DATA_FOLDER = Path(__file__).resolve().parent.parent / "data"


def whole_number(value, label):
    try:
        return int(value)
    except ValueError as error:
        raise ValueError(f"{label} must be a whole number.") from error


class DataController:
    """Manages courses, instructors, rooms, sections and time slots."""

    def __init__(self, university):
        self.university = university

    def save_item(self, kind, item, is_new):
        """Add a new item or update an old one."""
        data = self.university
        if kind == "courses":
            new = Course(item["code"].strip(), item["title"].strip(),
                         whole_number(item["sessions"], "Classes in a week"),
                         item["instructor_id"], item["section"],
                         bool(item["needs_lab"]))
            key, old_items, save = new.code, data.courses, data.save_course
        elif kind == "instructors":
            item["instructor_id"] = item["instructor_id"].strip()
            new = storage.instructor_from_dict(item)
            key, old_items = new.instructor_id, data.instructors
            save = data.save_instructor
        elif kind == "rooms":
            new = Classroom(item["room_no"].strip(),
                            whole_number(item["capacity"], "Capacity"),
                            item["room_type"])
            key, old_items, save = new.room_no, data.rooms, data.save_room
        else:
            new = Section(item["name"].strip(),
                          whole_number(item["size"], "Number of students"))
            key, old_items, save = new.name, data.sections, data.save_section
        if is_new and key in old_items:
            raise ValueError(f"{key} already exists.")
        save(new)

    def remove_item(self, kind, key):
        remove = {"courses": self.university.remove_course,
                  "instructors": self.university.remove_instructor,
                  "rooms": self.university.remove_room,
                  "sections": self.university.remove_section}[kind]
        remove(key)

    def set_slots(self, days, times):
        self.university.set_slots(days, times)


class TimetableController:
    """Generates, edits, saves, opens and exports the timetable."""

    def __init__(self, university, checker):
        self.university = university
        self.checker = checker

    def generate(self):
        scheduler = Scheduler(self.university, self.checker)
        self.university.timetable = scheduler.generate()

    def find_conflicts(self):
        timetable = self.university.timetable
        if not timetable.entries:
            return []
        return self.checker.find_conflicts(timetable)

    def edit_entry(self, index, change):
        """Change one class only if the new timetable has no conflict."""
        old = self.university.timetable.entries[index]
        new = ScheduleEntry(old.course_code, change["instructor_id"],
                            change["room_no"],
                            TimeSlot.read(change["day"], change["time"]))
        trial = self.university.timetable.copy()
        trial.replace_entry(index, new)
        problems = self.checker.find_conflicts(trial)
        if not problems:
            self.university.timetable = trial
        return problems

    def free_slots(self, index):
        """Find where a class can move with the same room and instructor."""
        entries = list(self.university.timetable.entries)
        old = entries.pop(index)
        free = []
        for slot in self.university.all_slots():
            new = ScheduleEntry(old.course_code, old.instructor_id,
                                old.room_no, slot)
            if (not self.checker.find_missing(new)
                    and not self.checker.check_entry(new)
                    and not any(self.checker.check_clash(new, other)
                                for other in entries
                                if not self.checker.find_missing(other))):
                free.append({"day": slot.day, "time": slot.time})
        return free

    def file_names(self):
        return sorted(path.stem for path in DATA_FOLDER.glob("*.json"))

    def file_path(self, name):
        if not re.fullmatch(r"[\w -]+", name):
            raise ValueError("Use only letters, numbers, - and _ in the name.")
        return DATA_FOLDER / f"{name}.json"

    def save(self, name):
        """Save the file. A timetable with conflicts is refused."""
        if self.find_conflicts():
            raise ValueError("The timetable has conflicts, so it was not "
                             "saved.")
        if name in ("sample_data", "conflict_data"):
            raise ValueError("The sample files cannot be replaced. Use "
                             "another name.")
        storage.save_file(self.file_path(name), self.university)

    def open(self, name):
        """Open a file and replace the present data with it."""
        path = self.file_path(name)
        if not path.exists():
            raise ValueError(f"The file {name} was not found.")
        loaded = storage.load_file(path)
        self.university.__dict__.update(loaded.__dict__)

    def export_csv(self):
        if not self.university.timetable.entries or self.find_conflicts():
            raise ValueError("Only a timetable without conflicts can be "
                             "exported.")
        return storage.make_csv(self.university)
