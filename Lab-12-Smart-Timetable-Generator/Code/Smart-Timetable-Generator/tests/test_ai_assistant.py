import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from ai_assistant import AiAssistant  # noqa: E402
from scheduler import Scheduler  # noqa: E402
from storage import load_file  # noqa: E402


def answer(**change):
    """Write an answer like the answer of an AI tool."""
    return json.dumps({"changes": [change], "reason": "test"})


class TestAiAssistant(unittest.TestCase):
    def setUp(self):
        data, _ = load_file(ROOT / "data" / "sample_data.json")
        self.timetable = Scheduler(data).generate()
        self.assistant = AiAssistant(data, self.timetable)
        codes = [entry.course_code for entry in self.timetable.classes]
        self.scd = codes.index("SCD") + 1

    def test_prompt_has_request(self):
        prompt = self.assistant.make_prompt("Move SCD to Thursday")
        self.assertIn("Move SCD to Thursday", prompt)

    def test_good_suggestion_waits_for_user(self):
        before = self.timetable.copy().classes
        result = self.assistant.read_answer(
            "Here it is: "
            + answer(
                **{"class": self.scd, "day": "Thursday", "time": "12:00-13:00"}
            )
        )
        self.assertEqual(result.problems, [])
        self.assertEqual(
            result.timetable.classes[self.scd - 1].day, "Thursday"
        )
        # The real timetable is the same until the user applies the suggestion
        self.assertEqual(self.timetable.classes, before)

    def test_bad_suggestion_has_problems(self):
        # The instructor of SCD is not available on Friday
        result = self.assistant.read_answer(
            answer(**{"class": self.scd, "day": "Friday"})
        )
        self.assertIn("not available", " ".join(result.problems))

    def test_wrong_answers_are_rejected(self):
        for text in (
            "",
            "Sorry, I cannot do it.",
            '{"changes": 5}',
            "[1]",
            answer(**{"class": 99, "day": "Monday"}),
            answer(**{"class": self.scd, "color": "red"}),
        ):
            with self.assertRaises(ValueError):
                self.assistant.read_answer(text)


if __name__ == "__main__":
    unittest.main()
