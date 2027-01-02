import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))

from scheduler import Scheduler  # noqa: E402
from storage import load_file  # noqa: E402


class TestScheduler(unittest.TestCase):
    def setUp(self):
        # Every test starts with the sample data
        self.data, _ = load_file(ROOT / "data" / "sample_data.json")

    def test_sample_data_gives_valid_timetable(self):
        timetable = Scheduler(self.data).generate()
        self.assertEqual(len(timetable.classes), 12)
        self.assertEqual(timetable.find_conflicts(self.data), [])

    def test_lab_course_is_in_laboratory(self):
        timetable = Scheduler(self.data).generate()
        rooms = [
            entry.room_no
            for entry in timetable.classes
            if entry.course_code == "SCD-LAB"
        ]
        self.assertEqual(rooms, ["Lab-1"])

    def test_no_laboratory_gives_error(self):
        self.data.remove_room("Lab-1")
        with self.assertRaises(ValueError):
            Scheduler(self.data).generate()

    def test_too_many_classes_gives_error(self):
        # There are only 20 time slots in the week
        self.data.courses["SCD"].sessions = 21
        with self.assertRaises(ValueError):
            Scheduler(self.data).generate()

    def test_no_courses_gives_error(self):
        self.data.courses = {}
        with self.assertRaises(ValueError):
            Scheduler(self.data).generate()


if __name__ == "__main__":
    unittest.main()
