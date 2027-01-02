import sys
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from storage import export_csv, load_file, save_file  # noqa: E402
from scheduler import Scheduler  # noqa: E402
from university_data import slot_minutes  # noqa: E402


class TestTimetable(unittest.TestCase):
    def setUp(self):
        self.data, _ = load_file(ROOT / "data" / "sample_data.json")
        self.timetable = Scheduler(self.data).generate()

    def find(self, code):
        """Return the number of the first class of a course."""
        codes = [entry.course_code for entry in self.timetable.classes]
        return codes.index(code)

    def try_edit(self, code, **changes):
        """Edit the first class of a course and return the messages."""
        index = self.find(code)
        new_class = replace(self.timetable.classes[index], **changes)
        problems = self.timetable.change_class(index, new_class, self.data)
        return " ".join(problems)

    def same_time_as(self, code):
        entry = self.timetable.classes[self.find(code)]
        return {"day": entry.day, "slot": entry.slot}

    def test_instructor_clash(self):
        # COAL and OS have the same instructor
        message = self.try_edit("COAL", **self.same_time_as("OS"))
        self.assertIn("Instructor clash", message)

    def test_room_clash(self):
        message = self.try_edit(
            "COAL", room_no="R-101", **self.same_time_as("SCD")
        )
        self.assertIn("Room clash", message)

    def test_section_clash(self):
        # SCD and OS are studied by the same section
        message = self.try_edit("SCD", **self.same_time_as("OS"))
        self.assertIn("Section clash", message)

    def test_wrong_edit_does_not_change_timetable(self):
        before = self.timetable.copy().classes
        self.try_edit("SCD", **self.same_time_as("OS"))
        self.assertEqual(self.timetable.classes, before)

    def test_correct_edit_is_accepted(self):
        message = self.try_edit("SCD", day="Thursday", slot="12:00-13:00")
        self.assertEqual(message, "")
        entry = self.timetable.classes[self.find("SCD")]
        self.assertEqual(entry.day, "Thursday")

    def test_small_room_is_rejected(self):
        message = self.try_edit("SCD", room_no="R-102")
        self.assertIn("35 seats", message)

    def test_wrong_room_type_is_rejected(self):
        self.assertIn(
            "needs a laboratory", self.try_edit("SCD-LAB", room_no="R-101")
        )

    def test_instructor_not_available(self):
        # The instructor of SCD is not available on Friday
        self.assertIn("not available", self.try_edit("SCD", day="Friday"))

    def test_instructor_of_other_course_is_rejected(self):
        self.assertIn(
            "not assigned", self.try_edit("SCD", instructor_id="I-03")
        )

    def test_missing_class_is_reported(self):
        self.timetable.classes.pop()
        self.assertEqual(len(self.timetable.find_conflicts(self.data)), 1)

    def test_save_and_load(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "saved.json"
            save_file(path, self.data, self.timetable)
            _, loaded = load_file(path)
        self.assertEqual(loaded.classes, self.timetable.classes)

    def test_timetable_with_conflict_is_not_saved(self):
        self.timetable.classes.pop()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "saved.json"
            with self.assertRaises(ValueError):
                save_file(path, self.data, self.timetable)
            self.assertFalse(path.exists())

    def test_export_csv(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "timetable.csv"
            export_csv(path, self.data, self.timetable)
            lines = path.read_text(encoding="utf-8-sig").splitlines()
        self.assertEqual(len(lines), 13)  # the heading and 12 classes

    def test_wrong_time_slots_are_rejected(self):
        for slot in ("9 to 10", "10:00-09:00", "25:00-26:00"):
            with self.assertRaises(ValueError):
                slot_minutes(slot)
        with self.assertRaises(ValueError):
            self.data.set_slots(["Monday"], ["09:00-10:00", "09:30-10:30"])


if __name__ == "__main__":
    unittest.main()
