"""The timetable and all the conflict checks."""

from dataclasses import dataclass

from classroom import LAB


@dataclass
class ClassEntry:
    """One class of the week."""

    course_code: str
    instructor_id: str
    room_no: str
    day: str
    slot: str

    def text(self):
        return (
            f"{self.course_code} in {self.room_no} on {self.day} {self.slot}"
        )


def check_class(entry, data):
    """Check one class without looking at the other classes."""
    name = entry.text()
    course = data.courses.get(entry.course_code)
    instructor = data.instructors.get(entry.instructor_id)
    room = data.rooms.get(entry.room_no)
    if course is None:
        return [f"{name}: this course is not in the data."]
    if instructor is None:
        return [
            f"{name}: instructor {entry.instructor_id} is not in the data."
        ]
    if room is None:
        return [f"{name}: room {entry.room_no} is not in the data."]
    if entry.day not in data.days or entry.slot not in data.slots:
        return [f"{name}: this day or time slot is not in the data."]

    problems = []
    if course.code not in instructor.courses:
        problems.append(
            f"{name}: {instructor.name} is not assigned to this " "course."
        )
    if not instructor.is_free(entry.day, entry.slot):
        problems.append(f"{name}: {instructor.name} is not available.")
    size = data.sections[course.section].size
    if room.capacity < size:
        problems.append(
            f"{name}: the room has {room.capacity} seats but "
            f"{course.section} has {size} students."
        )
    if course.needs_lab and room.room_type != LAB:
        problems.append(f"{name}: this course needs a laboratory.")
    if not course.needs_lab and room.room_type == LAB:
        problems.append(f"{name}: a lecture cannot be in a laboratory.")
    return problems


def check_clash(first, second, data):
    """Check two classes that may be at the same time."""
    if (first.day, first.slot) != (second.day, second.slot):
        return []
    problems = []
    names = f"{first.course_code} and {second.course_code}"
    time = f"{first.day} {first.slot}"
    if first.instructor_id == second.instructor_id:
        name = data.instructors[first.instructor_id].name
        problems.append(f"Instructor clash: {name} has {names} on {time}.")
    if first.room_no == second.room_no:
        problems.append(f"Room clash: {first.room_no} has {names} on {time}.")
    section = data.courses[first.course_code].section
    if section == data.courses[second.course_code].section:
        problems.append(f"Section clash: {section} has {names} on {time}.")
    return problems


class Timetable:
    def __init__(self, classes=None):
        self.classes = classes or []

    def copy(self):
        return Timetable(list(self.classes))

    def find_conflicts(self, data):
        """Return a list of all conflicts. An empty list means valid."""
        problems = []
        known = []  # classes whose course, instructor and room exist
        for entry in self.classes:
            problems += check_class(entry, data)
            if (
                entry.course_code in data.courses
                and entry.instructor_id in data.instructors
            ):
                known.append(entry)

        # Compare every class with the classes after it
        for i, first in enumerate(known):
            for second in known[i + 1:]:
                problems += check_clash(first, second, data)

        # Every course must get its weekly number of classes
        codes = [entry.course_code for entry in self.classes]
        for course in data.courses.values():
            count = codes.count(course.code)
            if count != course.sessions:
                problems.append(
                    f"{course.code} needs {course.sessions} classes "
                    f"in a week but has {count}."
                )
        return problems

    def change_class(self, index, new_class, data):
        """Change one class only if the new timetable has no conflict."""
        trial = self.copy()
        trial.classes[index] = new_class
        problems = trial.find_conflicts(data)
        if not problems:
            self.classes = trial.classes
        return problems
