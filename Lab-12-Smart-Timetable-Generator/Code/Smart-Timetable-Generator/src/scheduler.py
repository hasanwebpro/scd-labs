"""Scheduler class. It makes the weekly timetable automatically."""
from timetable import ScheduleEntry, Timetable

MAX_STEPS = 50000  # stop the search if it becomes too long


class Scheduler:
    def __init__(self, university, checker):
        self.university = university
        self.checker = checker
        self.steps = 0

    def generate(self):
        """Return a timetable without conflicts."""
        courses = self.university.courses.values()
        if not courses:
            raise ValueError("Add a course before generating the timetable.")
        # A course with 2 classes in a week is placed 2 times.
        # Lab courses come first, because they have fewer rooms.
        waiting = []
        for course in sorted(courses, key=lambda item: not item.needs_lab):
            waiting += [course] * course.sessions

        timetable = Timetable()
        self.steps = 0
        if not self.place(waiting, timetable):
            raise ValueError("No timetable was found for this data. Add more "
                             "rooms, times or free slots of the instructors.")
        return timetable

    def place(self, waiting, timetable):
        """Place the first waiting course, then the remaining courses."""
        if not waiting:
            return True  # every class has a place
        for entry in self.possible_entries(waiting[0], timetable):
            self.steps += 1
            if self.steps > MAX_STEPS:
                return False
            if self.fits(entry, timetable):
                timetable.add_entry(entry)
                if self.place(waiting[1:], timetable):
                    return True
                timetable.remove_last()  # go back and try another place
        return False

    def possible_entries(self, course, timetable):
        """List every slot and room for a course, the best day first."""
        def busy(slot):
            # Days with the same course or many classes are tried later
            today = [entry for entry in timetable.entries
                     if entry.slot.day == slot.day]
            same = [entry for entry in today
                    if entry.course_code == course.code]
            section = [entry for entry in today if course.section
                       == self.university.section_of(entry).name]
            return len(same), len(section)

        return [ScheduleEntry(course.code, course.instructor_id, room, slot)
                for slot in sorted(self.university.all_slots(), key=busy)
                for room in self.university.rooms]

    def fits(self, entry, timetable):
        """Check a new entry with the entries that are already placed."""
        if self.checker.check_entry(entry):
            return False
        return not any(self.checker.check_clash(entry, other)
                       for other in timetable.entries)
