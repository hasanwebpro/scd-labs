"""Instructor class."""
from dataclasses import dataclass


@dataclass
class Instructor:
    instructor_id: str
    name: str
    courses: list  # codes of the courses this instructor can teach
    available: list  # TimeSlot objects when the instructor is free

    def is_available(self, slot):
        return slot in self.available

    def can_teach(self, course):
        return course.code in self.courses
