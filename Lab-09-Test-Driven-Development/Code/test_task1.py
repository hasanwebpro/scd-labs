import unittest
from task1 import to_celsius, to_fahrenheit


class TestTemperature(unittest.TestCase):

    def test_freezing_point(self):
        self.assertEqual(to_celsius(32), 0)
        self.assertEqual(to_fahrenheit(0), 32)

    def test_boiling_point(self):
        self.assertEqual(to_celsius(212), 100)
        self.assertEqual(to_fahrenheit(100), 212)

    # Edge case: -40 is the same in both units
    def test_minus_forty(self):
        self.assertEqual(to_celsius(-40), -40)
        self.assertEqual(to_fahrenheit(-40), -40)

    # Edge case: decimal value, so we check that it is almost equal
    def test_body_temperature(self):
        self.assertAlmostEqual(to_celsius(98.6), 37)
        self.assertAlmostEqual(to_fahrenheit(37), 98.6)


if __name__ == "__main__":
    unittest.main(verbosity=2)
