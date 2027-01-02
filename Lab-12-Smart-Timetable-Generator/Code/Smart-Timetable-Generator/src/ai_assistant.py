"""AI Timetable Assistant.

The AI tool only gives a suggestion. This program checks the suggestion, and
the user confirms it before the timetable changes.
"""
import json
from dataclasses import asdict, dataclass

import storage
from timetable import ScheduleEntry, Timetable
from time_slot import TimeSlot


@dataclass
class Suggestion:
    timetable: Timetable  # a copy with the suggested changes
    changes: list  # the changes in simple words
    reason: str  # the reason given by the AI tool
    problems: list  # conflicts found by this program


class AiAssistant:
    def __init__(self, university, checker):
        self.university = university
        self.checker = checker
        self.suggestion = None  # waits here until the user applies it

    def make_prompt(self, request):
        """Write the prompt that the user gives to the AI tool."""
        data = self.university
        if not request.strip():
            raise ValueError("Write your request first.")
        if not data.timetable.entries:
            raise ValueError("Generate a timetable first.")
        lines = [
            "You help a university coordinator to change a weekly timetable.",
            f"Request: {request.strip()}", "",
            "Classes (number, course, title, section, instructor, room, day, "
            "time):"]
        for number, entry in enumerate(data.timetable.entries, start=1):
            course = data.courses.get(entry.course_code)
            if course is None:
                continue
            lines.append(f"{number}, {course.code}, {course.title}, "
                         f"{course.section}, {entry.instructor_id}, "
                         f"{entry.room_no}, {entry.slot.day}, "
                         f"{entry.slot.time}")
        lines += ["", "Instructors:"]
        lines += [json.dumps(storage.instructor_to_dict(item))
                  for item in data.instructors.values()]
        lines += ["", "Rooms:"]
        lines += [json.dumps(asdict(item)) for item in data.rooms.values()]
        lines += ["", "Sections:"]
        lines += [json.dumps(asdict(item)) for item in data.sections.values()]
        lines += [
            "", "Days: " + ", ".join(data.days),
            "Times: " + ", ".join(data.times), "",
            "Rules: an instructor, room or section cannot have two classes",
            "at one time. The instructor must be available. The room must",
            "have enough seats. Laboratory courses need a laboratory.", "",
            "Answer only with JSON in this format. Give only the fields that",
            "change. Use the class number, room number and instructor ID:",
            '{"changes": [{"class": 1, "day": "Monday", '
            '"time": "09:00-10:00", "room": "R-101", "instructor": "I-01"}], '
            '"reason": "short reason"}']
        return "\n".join(lines)

    def read_answer(self, answer):
        """Read the AI answer and check it on a copy of the timetable."""
        self.suggestion = None
        # Some AI tools write extra text before or after the JSON
        start, end = answer.find("{"), answer.rfind("}") + 1
        try:
            content = json.loads(answer[start:end])
            changes = content["changes"]
            reason = str(content.get("reason", ""))
            trial = self.university.timetable.copy()
            texts = [self.try_change(trial, change) for change in changes]
        except (json.JSONDecodeError, KeyError, TypeError,
                AttributeError) as error:
            raise ValueError("The AI answer is not in the correct format.") \
                from error
        if not texts:
            raise ValueError("The AI tool suggested no change. " + reason)
        problems = self.checker.find_conflicts(trial)
        self.suggestion = Suggestion(trial, texts, reason, problems)
        return self.suggestion

    def try_change(self, trial, change):
        """Make one suggested change in the copy."""
        number = change["class"]
        if number not in range(1, len(trial.entries) + 1):
            raise ValueError(f"The AI tool used a wrong class: {number}.")
        if set(change) - {"class", "day", "time", "room", "instructor"}:
            raise ValueError("The AI tool used a field that is not allowed.")
        old = trial.entries[number - 1]
        new = ScheduleEntry(
            old.course_code, change.get("instructor", old.instructor_id),
            change.get("room", old.room_no),
            TimeSlot.read(change.get("day", old.slot.day),
                          change.get("time", old.slot.time)))
        trial.replace_entry(number - 1, new)
        text = f"{old.text()} changes to {new.slot.text()} in {new.room_no}"
        if new.instructor_id != old.instructor_id:
            text += f" with {new.instructor_id}"
        return text

    def apply(self):
        """Use the suggestion after the user has confirmed it."""
        if self.suggestion is None or self.suggestion.problems:
            raise ValueError("There is no correct suggestion to apply.")
        self.university.timetable = self.suggestion.timetable
        self.suggestion = None
