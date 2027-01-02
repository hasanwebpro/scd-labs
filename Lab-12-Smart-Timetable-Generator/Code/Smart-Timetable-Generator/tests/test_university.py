import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from controllers import DataController  # noqa: E402
from storage import load_file  # noqa: E402
from time_slot import TimeSlot  # noqa: E402


class TestUniversity(unittest.TestCase):
    def setUp(self):
        self.data = load_file(ROOT / "data" / "sample_data.json")
        self.controller = DataController(self.data)
        self.course = {"code": "AI", "title": "Artificial Intelligence",
                       "sessions": "2", "instructor_id": "I-02",
                       "section": "SE-B", "needs_lab": False}

    def test_add_update_and_remove_course(self):
        self.controller.save_item("courses", self.course, True)
        # The course is also added to the list of the instructor
        self.assertIn("AI", self.data.instructors["I-02"].courses)
        self.course["sessions"] = "3"
        self.controller.save_item("courses", self.course, False)
        self.assertEqual(self.data.courses["AI"].sessions, 3)
        self.controller.remove_item("courses", "AI")
        self.assertNotIn("AI", self.data.courses)

    def test_same_code_is_rejected(self):
        self.course["code"] = "SCD"
        with self.assertRaises(ValueError):
            self.controller.save_item("courses", self.course, True)

    def test_wrong_input_is_rejected(self):
        for name, value in (("title", " "), ("sessions", "two"),
                            ("sessions", "0"), ("section", "SE-Z")):
            with self.assertRaises(ValueError):
                self.controller.save_item(
                    "courses", {**self.course, name: value}, True)

    def test_used_section_is_not_removed(self):
        with self.assertRaises(ValueError):
            self.controller.remove_item("sections", "SE-A")

    def test_wrong_times_are_rejected(self):
        for time in ("9 to 10", "10:00-09:00", "25:00-26:00"):
            with self.assertRaises(ValueError):
                TimeSlot.read("Monday", time)
        with self.assertRaises(ValueError):
            self.controller.set_slots(["Monday"],
                                      ["09:00-10:00", "09:30-10:30"])

    def test_part_of_the_time_overlaps(self):
        first = TimeSlot.read("Monday", "09:00-10:00")
        self.assertTrue(first.overlaps(TimeSlot.read("Monday", "09:30-10:30")))
        self.assertFalse(first.overlaps(TimeSlot.read("Monday",
                                                      "10:00-11:00")))


if __name__ == "__main__":
    unittest.main()
