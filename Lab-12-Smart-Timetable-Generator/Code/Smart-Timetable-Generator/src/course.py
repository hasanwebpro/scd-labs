"""Course and Section classes."""

from dataclasses import dataclass


@dataclass
class Section:
    name: str
    size: int  # number of students


@dataclass
class Course:
    code: str
    title: str
    sessions: int  # number of classes in one week
    instructor_id: str
    section: str
    needs_lab: bool
