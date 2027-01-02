"""Keeps the courses, instructors, rooms, sections and time slots."""

import re

from classroom import LAB, LECTURE


def slot_minutes(slot):
    """Change "09:00-10:30" into minutes: (540, 630)."""
    match = re.fullmatch(r"(\d\d):(\d\d)-(\d\d):(\d\d)", slot)
    if not match:
        raise ValueError(f"Write the time slot like 09:00-10:00, not {slot}.")
    hour1, minute1, hour2, minute2 = [int(part) for part in match.groups()]
    if max(hour1, hour2) > 23 or max(minute1, minute2) > 59:
        raise ValueError(f"{slot} is not a correct time.")
    start, end = hour1 * 60 + minute1, hour2 * 60 + minute2
    if start >= end:
        raise ValueError(f"The slot {slot} must end after it starts.")
    return start, end


def check_text(value, label):
    if not value.strip():
        raise ValueError(f"{label} cannot be empty.")


def check_positive(number, label):
    if number < 1:
        raise ValueError(f"{label} must be 1 or more.")


class UniversityData:
    def __init__(self):
        self.days = []
        self.slots = []
        # Dictionaries, so that an item is found quickly by its code
        self.sections = {}
        self.courses = {}
        self.instructors = {}
        self.rooms = {}

    # The save functions add a new item or update the old one.

    def save_section(self, section):
        check_text(section.name, "Section name")
        check_positive(section.size, "Section size")
        self.sections[section.name] = section

    def save_instructor(self, instructor):
        check_text(instructor.instructor_id, "Instructor ID")
        check_text(instructor.name, "Instructor name")
        for course in self.courses.values():
            main = course.instructor_id == instructor.instructor_id
            if main and course.code not in instructor.courses:
                raise ValueError(
                    f"{instructor.name} must keep {course.code}, "
                    "because this course is assigned to them."
                )
        self.instructors[instructor.instructor_id] = instructor

    def save_room(self, room):
        check_text(room.room_no, "Room number")
        check_positive(room.capacity, "Capacity")
        if room.room_type not in (LECTURE, LAB):
            raise ValueError(f"Room type must be {LECTURE} or {LAB}.")
        self.rooms[room.room_no] = room

    def save_course(self, course):
        check_text(course.code, "Course code")
        check_text(course.title, "Course title")
        check_positive(course.sessions, "Weekly classes")
        if course.instructor_id not in self.instructors:
            raise ValueError("Select an instructor from the list.")
        if course.section not in self.sections:
            raise ValueError("Select a section from the list.")
        self.courses[course.code] = course
        # The instructor of the course must be allowed to teach it
        instructor = self.instructors[course.instructor_id]
        if course.code not in instructor.courses:
            instructor.courses.append(course.code)

    def remove_section(self, name):
        for course in self.courses.values():
            if course.section == name:
                raise ValueError(
                    f"{name} is used by the course {course.code}."
                )
        del self.sections[name]

    def remove_instructor(self, instructor_id):
        for course in self.courses.values():
            if course.instructor_id == instructor_id:
                raise ValueError(f"{instructor_id} teaches {course.code}.")
        del self.instructors[instructor_id]

    def remove_room(self, room_no):
        del self.rooms[room_no]

    def remove_course(self, code):
        del self.courses[code]
        for instructor in self.instructors.values():
            if code in instructor.courses:
                instructor.courses.remove(code)

    def set_slots(self, days, slots):
        """Change the working days and time slots."""
        if not days or not slots:
            raise ValueError("Enter at least one day and one time slot.")
        if len(set(days)) < len(days):
            raise ValueError("A day is written two times.")
        slots = sorted(slots, key=slot_minutes)
        # Each slot must start after the slot before it has finished
        for first, second in zip(slots, slots[1:]):
            if slot_minutes(second)[0] < slot_minutes(first)[1]:
                raise ValueError(f"{first} and {second} overlap.")
        self.days = days
        self.slots = slots
