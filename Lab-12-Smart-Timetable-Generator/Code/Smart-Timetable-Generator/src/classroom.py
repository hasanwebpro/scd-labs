"""Classroom class."""
from dataclasses import dataclass

LECTURE = "Lecture Room"
LAB = "Laboratory"


@dataclass
class Classroom:
    room_no: str
    capacity: int
    room_type: str  # LECTURE or LAB

    def has_seats(self, section):
        return self.capacity >= section.size

    def is_suitable(self, course):
        """A lab course needs a laboratory, a lecture needs a lecture room."""
        return course.needs_lab == (self.room_type == LAB)
