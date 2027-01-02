import unittest
from task2 import reverse_string, is_palindrome, count_vowels


class TestStrings(unittest.TestCase):

    def test_reverse_word(self):
        self.assertEqual(reverse_string("Karachi"), "ihcaraK")

    def test_reverse_empty(self):
        self.assertEqual(reverse_string(""), "")

    def test_palindrome(self):
        self.assertTrue(is_palindrome("level"))

    def test_palindrome_with_space_and_capital(self):
        self.assertTrue(is_palindrome("Nurses run"))

    def test_not_palindrome(self):
        self.assertFalse(is_palindrome("python"))

    def test_count_vowels(self):
        self.assertEqual(count_vowels("University"), 4)

    def test_no_vowels(self):
        self.assertEqual(count_vowels("sky"), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
