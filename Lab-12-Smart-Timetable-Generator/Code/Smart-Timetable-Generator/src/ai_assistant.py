"""AI Timetable Assistant.

The AI tool only gives a suggestion. This program checks the suggestion, and
the user confirms it before the timetable changes.
"""

import json
from dataclasses import asdict, dataclass, replace

from timetable import Timetable

# The names used in the AI answer and the names used in ClassEntry
FIELDS = {
    "day": "day",
    "time": "slot",
    "room": "room_no",
    "instructor": "instructor_id",
}


@dataclass
class Suggestion:
    timetable: Timetable  # a copy with the suggested changes
    changes: list  # the changes in simple words
    reason: str  # the reason given by the AI tool
    problems: list  # conflicts found by this program


class AiAssistant:
    def __init__(self, data, timetable):
        self.data = data
        self.timetable = timetable

    def make_prompt(self, request):
        """Write the prompt that the user gives to the AI tool."""
        if not request.strip():
            raise ValueError("Write your request first.")
        if not self.timetable.classes:
            raise ValueError("Generate a timetable first.")
        lines = [
            "You help a university coordinator to change a weekly timetable.",
            f"Request: {request.strip()}",
            "",
            "Classes (number, course, title, section, instructor, room, day, "
            "time):",
        ]
        for number, entry in enumerate(self.timetable.classes, start=1):
            course = self.data.courses[entry.course_code]
            lines.append(
                f"{number}, {course.code}, {course.title}, "
                f"{course.section}, {entry.instructor_id}, "
                f"{entry.room_no}, {entry.day}, {entry.slot}"
            )
        lines += ["", "Instructors:"]
        for person in self.data.instructors.values():
            lines.append(json.dumps(asdict(person)))
        lines += ["", "Rooms:"]
        lines += [
            json.dumps(asdict(room)) for room in self.data.rooms.values()
        ]
        lines += ["", "Sections:"]
        lines += [
            json.dumps(asdict(item)) for item in self.data.sections.values()
        ]
        lines += [
            "",
            "Days: " + ", ".join(self.data.days),
            "Time slots: " + ", ".join(self.data.slots),
            "",
            "Rules: an instructor, room or section cannot have two classes",
            "at one time. The instructor must be available. The room must",
            "have enough seats. Laboratory courses need a laboratory.",
            "",
            "Answer only with JSON in this format. Give only the fields that",
            "change. Use the class number, room number and instructor ID:",
            '{"changes": [{"class": 1, "day": "Monday", '
            '"time": "09:00-10:00", "room": "R-101", "instructor": "I-01"}], '
            '"reason": "short reason"}',
        ]
        return "\n".join(lines)

    def read_answer(self, answer):
        """Read the AI answer and check it on a copy of the timetable."""
        # Some AI tools write extra text before or after the JSON
        start, end = answer.find("{"), answer.rfind("}")
        try:
            content = json.loads(answer[start:end + 1])
            changes = content["changes"]
            reason = str(content.get("reason", ""))
            trial = self.timetable.copy()
            texts = [self.apply_change(trial, change) for change in changes]
        except (json.JSONDecodeError, KeyError, TypeError) as error:
            raise ValueError(
                "The AI answer is not in the correct format."
            ) from error
        if not texts:
            raise ValueError("The AI tool suggested no change. " + reason)
        return Suggestion(
            trial, texts, reason, trial.find_conflicts(self.data)
        )

    def apply_change(self, trial, change):
        """Make one suggested change in the copy."""
        number = change["class"]
        if number not in range(1, len(trial.classes) + 1):
            raise ValueError(
                f"The AI tool used a wrong class number: {number}."
            )
        old = trial.classes[number - 1]
        new_values = {
            FIELDS[key]: str(value)
            for key, value in change.items()
            if key != "class"
        }
        new = replace(old, **new_values)
        trial.classes[number - 1] = new
        return f"{old.text()}  ->  {new.room_no}, {new.day} {new.slot}" + (
            f", {new.instructor_id}"
            if new.instructor_id != old.instructor_id
            else ""
        )
