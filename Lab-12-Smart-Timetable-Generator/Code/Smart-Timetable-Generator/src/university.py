"""University class. It keeps all the data and checks the input."""
from classroom import LAB, LECTURE
from time_slot import TimeSlot
from timetable import Timetable


def check_text(value, label):
    if not value.strip():
        raise ValueError(f"{label} cannot be empty.")


def check_positive(number, label):
    if number < 1:
        raise ValueError(f"{label} must be 1 or more.")


class University:
    def __init__(self):
        self.days = []
        self.times = []  # "09:00-10:00", "10:00-11:00"
        # Dictionaries, so that an item is found quickly by its code
        self.sections = {}
        self.courses = {}
        self.instructors = {}
        self.rooms = {}
        self.timetable = Timetable()

    def all_slots(self):
        """Every time slot of the week."""
        return [TimeSlot.read(day, time)
                for day in self.days for time in self.times]

    def section_of(self, entry):
        """The section that attends a class."""
        return self.sections[self.courses[entry.course_code].section]

    # The save functions add a new item or update the old one.

    def save_section(self, section):
        check_text(section.name, "Section name")
        check_positive(section.size, "Number of students")
        self.sections[section.name] = section

    def save_instructor(self, instructor):
        check_text(instructor.instructor_id, "Instructor ID")
        check_text(instructor.name, "Instructor name")
        for course in self.courses.values():
            if (course.instructor_id == instructor.instructor_id
                    and not instructor.can_teach(course)):
                raise ValueError(f"{instructor.name} must keep {course.code}, "
                                 "because this course is assigned to them.")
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
        check_positive(course.sessions, "Classes in a week")
        if course.instructor_id not in self.instructors:
            raise ValueError("Select an instructor from the list.")
        if course.section not in self.sections:
            raise ValueError("Select a section from the list.")
        self.courses[course.code] = course
        # The instructor of the course must be allowed to teach it
        instructor = self.instructors[course.instructor_id]
        if not instructor.can_teach(course):
            instructor.courses.append(course.code)

    def remove_section(self, name):
        for course in self.courses.values():
            if course.section == name:
                raise ValueError(f"{name} is used by {course.code}.")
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
        self.timetable.remove_course(code)
        for instructor in self.instructors.values():
            if code in instructor.courses:
                instructor.courses.remove(code)

    def set_slots(self, days, times):
        """Change the working days and the times of a day."""
        if not days or not times:
            raise ValueError("Enter at least one day and one time.")
        if len(set(days)) < len(days):
            raise ValueError("A day is written two times.")
        times = sorted(times)
        slots = [TimeSlot.read(days[0], time) for time in times]
        for first, second in zip(slots, slots[1:]):
            if first.overlaps(second):
                raise ValueError(f"{first.time} and {second.time} overlap.")
        self.days = days
        self.times = times
