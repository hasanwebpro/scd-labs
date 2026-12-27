import unittest

from temperature import to_celsius, to_fahrenheit

# (fahrenheit, celsius) pairs that are known to be equal
KNOWN_PAIRS = [(32, 0), (212, 100), (98.6, 37), (-40, -40), (0, -17.7777778)]


class TestTemperature(unittest.TestCase):
    def test_to_celsius_known_values(self):
        for fahrenheit, celsius in KNOWN_PAIRS:
            with self.subTest(fahrenheit=fahrenheit):
                self.assertAlmostEqual(to_celsius(fahrenheit), celsius)

    def test_to_fahrenheit_known_values(self):
        for fahrenheit, celsius in KNOWN_PAIRS:
            with self.subTest(celsius=celsius):
                self.assertAlmostEqual(to_fahrenheit(celsius), fahrenheit)

    def test_converting_there_and_back_gives_same_value(self):
        self.assertAlmostEqual(to_celsius(to_fahrenheit(21.5)), 21.5)

    def test_absolute_zero_is_allowed(self):
        self.assertAlmostEqual(to_celsius(-459.67), -273.15)
        self.assertAlmostEqual(to_fahrenheit(-273.15), -459.67)

    def test_below_absolute_zero_is_rejected(self):
        with self.assertRaises(ValueError):
            to_celsius(-460)
        with self.assertRaises(ValueError):
            to_fahrenheit(-274)


if __name__ == "__main__":
    unittest.main(verbosity=2)
