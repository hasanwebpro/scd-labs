"""TimeSlot class."""
import re
from dataclasses import dataclass


@dataclass(frozen=True)
class TimeSlot:
    """One time of one day, for example Monday 09:00-10:00."""
    day: str
    start: str  # "09:00"
    end: str  # "10:00"

    @classmethod
    def read(cls, day, time):
        """Make a time slot from "Monday" and "09:00-10:00"."""
        hour = r"([01]\d|2[0-3]):[0-5]\d"  # 00:00 to 23:59
        if not re.fullmatch(f"{hour}-{hour}", time):
            raise ValueError(f"Write the time like 09:00-10:00, not {time}.")
        start, end = time.split("-")
        if start >= end:
            raise ValueError(f"The time {time} must end after it starts.")
        return cls(day, start, end)

    @property
    def time(self):
        return f"{self.start}-{self.end}"

    def text(self):
        return f"{self.day} {self.time}"

    def overlaps(self, other):
        """Check if two time slots share some time."""
        # "09:00" and "10:00" can be compared, because both have 5 letters
        return (self.day == other.day and self.start < other.end
                and other.start < self.end)
