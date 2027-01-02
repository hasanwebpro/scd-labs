import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from conflict_checker import ConflictChecker  # noqa: E402
from scheduler import Scheduler  # noqa: E402
from storage import load_file  # noqa: E402


class TestScheduler(unittest.TestCase):
    def setUp(self):
        # Every test starts with the sample data
        self.data = load_file(ROOT / "data" / "sample_data.json")
        self.checker = ConflictChecker(self.data)
        self.scheduler = Scheduler(self.data, self.checker)

    def test_sample_data_gives_valid_timetable(self):
        timetable = self.scheduler.generate()
        self.assertEqual(len(timetable.entries), 12)
        self.assertEqual(self.checker.find_conflicts(timetable), [])

    def test_lab_course_is_in_laboratory(self):
        timetable = self.scheduler.generate()
        rooms = [entry.room_no for entry in timetable.entries
                 if entry.course_code == "SCD-LAB"]
        self.assertEqual(rooms, ["Lab-1"])

    def test_no_laboratory_gives_error(self):
        self.data.remove_room("Lab-1")
        with self.assertRaises(ValueError):
            self.scheduler.generate()

    def test_too_many_classes_gives_error(self):
        # There are only 20 time slots in the week
        self.data.courses["SCD"].sessions = 21
        with self.assertRaises(ValueError):
            self.scheduler.generate()

    def test_no_courses_gives_error(self):
        self.data.courses = {}
        with self.assertRaises(ValueError):
            self.scheduler.generate()


if __name__ == "__main__":
    unittest.main()
