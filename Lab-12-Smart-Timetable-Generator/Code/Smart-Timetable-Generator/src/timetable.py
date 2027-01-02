"""ScheduleEntry and Timetable classes."""
from dataclasses import dataclass

from time_slot import TimeSlot


@dataclass(frozen=True)
class ScheduleEntry:
    """One class of the week. An edit makes a new entry."""
    course_code: str
    instructor_id: str
    room_no: str
    slot: TimeSlot

    def text(self):
        return f"{self.course_code} in {self.room_no} on {self.slot.text()}"


class Timetable:
    def __init__(self, entries=None):
        self.entries = entries or []

    def copy(self):
        return Timetable(list(self.entries))

    def add_entry(self, entry):
        self.entries.append(entry)

    def remove_last(self):
        self.entries.pop()

    def replace_entry(self, index, entry):
        self.entries[index] = entry

    def remove_course(self, code):
        self.entries = [entry for entry in self.entries
                        if entry.course_code != code]

    def count_course(self, code):
        return len([1 for entry in self.entries if entry.course_code == code])
