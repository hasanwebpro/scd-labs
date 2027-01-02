"""Instructor class."""

from dataclasses import dataclass


@dataclass
class Instructor:
    instructor_id: str
    name: str
    courses: list  # codes of the courses this instructor can teach
    available: dict  # free time slots of each day, {"Monday": ["09:00-10:00"]}

    def is_free(self, day, slot):
        return slot in self.available.get(day, [])
