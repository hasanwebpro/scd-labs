"""Makes a weekly timetable automatically."""

from timetable import ClassEntry, Timetable, check_clash, check_class

MAX_STEPS = 100000  # stop the search if it becomes too long


class Scheduler:
    def __init__(self, data):
        self.data = data
        self.steps = 0

    def generate(self):
        """Return a timetable without conflicts."""
        if not self.data.courses:
            raise ValueError("Add a course before generating the timetable.")
        # A course with 2 weekly classes is placed 2 times.
        # Laboratory courses come first, because they have fewer rooms.
        waiting = []
        for course in sorted(
            self.data.courses.values(), key=lambda course: not course.needs_lab
        ):
            waiting += [course] * course.sessions

        timetable = Timetable()
        self.steps = 0
        if not self.place(waiting, timetable):
            raise ValueError(
                "No timetable was found for this data. Add more "
                "rooms, time slots or instructor availability."
            )
        return timetable

    def place(self, waiting, timetable):
        """Place the first waiting course, then the remaining courses."""
        if not waiting:
            return True  # every class has a place
        course = waiting[0]
        for entry in self.possible_classes(course, timetable):
            self.steps += 1
            if self.steps > MAX_STEPS:
                return False
            if self.fits(entry, timetable):
                timetable.classes.append(entry)
                if self.place(waiting[1:], timetable):
                    return True
                timetable.classes.pop()  # go back and try another place
        return False

    def possible_classes(self, course, timetable):
        """List every day, slot and room for a course, best day first."""

        def busy(day):
            # Days with the same course or many classes are tried later
            today = [entry for entry in timetable.classes if entry.day == day]
            same = [
                entry for entry in today if entry.course_code == course.code
            ]
            section = [
                entry
                for entry in today
                if course.section
                == self.data.courses[entry.course_code].section
            ]
            return len(same), len(section)

        return [
            ClassEntry(course.code, course.instructor_id, room, day, slot)
            for day in sorted(self.data.days, key=busy)
            for slot in self.data.slots
            for room in self.data.rooms
        ]

    def fits(self, entry, timetable):
        """Check a new class with the classes that are already placed."""
        if check_class(entry, self.data):
            return False
        return not any(
            check_clash(entry, other, self.data) for other in timetable.classes
        )
