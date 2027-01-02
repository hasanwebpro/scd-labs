"""Classroom class."""

from dataclasses import dataclass

LECTURE = "Lecture Room"
LAB = "Laboratory"


@dataclass
class Classroom:
    room_no: str
    capacity: int
    room_type: str  # LECTURE or LAB
