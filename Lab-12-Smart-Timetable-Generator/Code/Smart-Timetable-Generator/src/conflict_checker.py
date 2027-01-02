"""ConflictChecker class. It checks all the scheduling constraints."""
from classroom import LAB, LECTURE


class ConflictChecker:
    def __init__(self, university):
        self.university = university

    def find_conflicts(self, timetable):
        """Return a list of all conflicts. An empty list means valid."""
        problems = []
        known = []  # entries whose course, instructor and room exist
        for entry in timetable.entries:
            missing = self.find_missing(entry)
            if missing:
                problems.append(missing)
            else:
                problems += self.check_entry(entry)
                known.append(entry)

        # Compare every entry with the entries after it
        for number, first in enumerate(known, start=1):
            for second in known[number:]:
                problems += self.check_clash(first, second)

        # Every course must get its number of classes in a week
        for course in self.university.courses.values():
            count = timetable.count_course(course.code)
            if count != course.sessions:
                problems.append(f"{course.code} needs {course.sessions} "
                                f"classes in a week but has {count}.")
        return problems

    def find_missing(self, entry):
        """Return a message if the entry uses something that was removed."""
        data = self.university
        for name, found in (
                (entry.course_code, entry.course_code in data.courses),
                (entry.instructor_id, entry.instructor_id in data.instructors),
                (entry.room_no, entry.room_no in data.rooms),
                (entry.slot.text(), entry.slot in data.all_slots())):
            if not found:
                return f"{entry.text()}: {name} is not in the data."
        return ""

    def check_entry(self, entry):
        """Check one entry without looking at the other entries."""
        data = self.university
        course = data.courses[entry.course_code]
        instructor = data.instructors[entry.instructor_id]
        room = data.rooms[entry.room_no]
        section = data.section_of(entry)
        problems = []
        if not instructor.can_teach(course):
            problems.append(f"{course.code}: {instructor.name} is not "
                            "assigned to this course.")
        if not instructor.is_available(entry.slot):
            problems.append(f"{course.code}: {instructor.name} is not "
                            f"available on {entry.slot.text()}.")
        if not room.has_seats(section):
            problems.append(f"{course.code}: {room.room_no} has "
                            f"{room.capacity} seats but {section.name} has "
                            f"{section.size} students.")
        if not room.is_suitable(course):
            needed = LAB if course.needs_lab else LECTURE
            problems.append(f"{course.code}: {room.room_no} is not a "
                            f"{needed}.")
        return problems

    def check_clash(self, first, second):
        """Check two entries that may be at the same time."""
        if not first.slot.overlaps(second.slot):
            return []
        data = self.university
        names = (f"{first.course_code} and {second.course_code} on "
                 f"{first.slot.text()}.")
        problems = []
        if first.instructor_id == second.instructor_id:
            instructor = data.instructors[first.instructor_id]
            problems.append(f"Instructor clash: {instructor.name} has {names}")
        if first.room_no == second.room_no:
            problems.append(f"Room clash: {first.room_no} has {names}")
        section = data.section_of(first)
        if section == data.section_of(second):
            problems.append(f"Section clash: {section.name} has {names}")
        return problems
