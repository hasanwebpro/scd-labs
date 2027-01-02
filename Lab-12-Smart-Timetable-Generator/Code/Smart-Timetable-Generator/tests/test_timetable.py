import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from conflict_checker import ConflictChecker  # noqa: E402
from controllers import TimetableController  # noqa: E402
from storage import load_file  # noqa: E402


class TestTimetable(unittest.TestCase):
    def setUp(self):
        self.data = load_file(ROOT / "data" / "sample_data.json")
        self.controller = TimetableController(self.data,
                                              ConflictChecker(self.data))
        self.controller.generate()

    def find(self, code):
        """Return the number of the first class of a course."""
        codes = [entry.course_code for entry in self.data.timetable.entries]
        return codes.index(code)

    def try_edit(self, code, **changes):
        """Edit the first class of a course and return the messages."""
        index = self.find(code)
        entry = self.data.timetable.entries[index]
        change = {"day": entry.slot.day, "time": entry.slot.time,
                  "room_no": entry.room_no,
                  "instructor_id": entry.instructor_id, **changes}
        return " ".join(self.controller.edit_entry(index, change))

    def time_of(self, code):
        slot = self.data.timetable.entries[self.find(code)].slot
        return {"day": slot.day, "time": slot.time}

    def test_instructor_clash(self):
        # COAL and OS have the same instructor
        message = self.try_edit("COAL", **self.time_of("OS"))
        self.assertIn("Instructor clash", message)

    def test_room_clash(self):
        message = self.try_edit("COAL", room_no="R-101",
                                **self.time_of("SCD"))
        self.assertIn("Room clash", message)

    def test_section_clash(self):
        # SCD and OS are studied by the same section
        message = self.try_edit("SCD", **self.time_of("OS"))
        self.assertIn("Section clash", message)

    def test_wrong_edit_does_not_change_timetable(self):
        before = list(self.data.timetable.entries)
        self.try_edit("SCD", **self.time_of("OS"))
        self.assertEqual(self.data.timetable.entries, before)

    def test_correct_edit_is_accepted(self):
        message = self.try_edit("SCD", day="Thursday", time="12:00-13:00")
        self.assertEqual(message, "")
        self.assertEqual(self.time_of("SCD")["day"], "Thursday")

    def test_small_room_is_rejected(self):
        self.assertIn("35 seats", self.try_edit("SCD", room_no="R-102"))

    def test_wrong_room_type_is_rejected(self):
        self.assertIn("not a Laboratory",
                      self.try_edit("SCD-LAB", room_no="R-101"))
        self.assertIn("not a Lecture Room",
                      self.try_edit("COAL", room_no="Lab-1"))

    def test_instructor_not_available(self):
        # The instructor of SCD is not available on Friday
        self.assertIn("not available", self.try_edit("SCD", day="Friday"))

    def test_instructor_of_other_course_is_rejected(self):
        self.assertIn("not assigned",
                      self.try_edit("SCD", instructor_id="I-03"))

    def test_free_slots_make_no_conflict(self):
        index = self.find("SCD")
        for slot in self.controller.free_slots(index):
            self.assertEqual(self.try_edit("SCD", **slot), "")

    def test_missing_class_is_reported(self):
        self.data.timetable.remove_last()
        self.assertEqual(len(self.controller.find_conflicts()), 1)

    def test_removed_room_is_reported(self):
        self.data.remove_room("Lab-1")
        self.assertIn("Lab-1 is not in the data",
                      " ".join(self.controller.find_conflicts()))

    def test_save_and_open(self):
        before = list(self.data.timetable.entries)
        with tempfile.TemporaryDirectory() as folder:
            with patch("controllers.DATA_FOLDER", Path(folder)):
                self.controller.save("saved")
                self.controller.generate()
                self.controller.open("saved")
        self.assertEqual(self.data.timetable.entries, before)

    def test_timetable_with_conflict_is_not_saved(self):
        self.data.timetable.remove_last()
        with tempfile.TemporaryDirectory() as folder:
            with patch("controllers.DATA_FOLDER", Path(folder)):
                with self.assertRaises(ValueError):
                    self.controller.save("saved")
            self.assertEqual(list(Path(folder).iterdir()), [])

    def test_wrong_file_name_is_rejected(self):
        with self.assertRaises(ValueError):
            self.controller.save("../other")

    def test_export_csv(self):
        lines = self.controller.export_csv().splitlines()
        self.assertEqual(len(lines), 13)  # the heading and 12 classes


if __name__ == "__main__":
    unittest.main()
