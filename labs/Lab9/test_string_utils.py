import unittest

from string_utils import count_vowels, is_palindrome, reverse_string


class TestReverseString(unittest.TestCase):
    def test_word(self):
        self.assertEqual(reverse_string("Karachi"), "ihcaraK")

    def test_spaces_are_kept(self):
        self.assertEqual(reverse_string("lab 9 "), " 9 bal")

    def test_empty_string(self):
        self.assertEqual(reverse_string(""), "")


class TestIsPalindrome(unittest.TestCase):
    def test_palindrome_word(self):
        self.assertTrue(is_palindrome("level"))

    def test_not_a_palindrome(self):
        self.assertFalse(is_palindrome("python"))

    def test_capitals_spaces_and_punctuation_are_ignored(self):
        self.assertTrue(is_palindrome("Was it a car, or a cat, I saw?"))

    def test_empty_and_single_letter(self):
        self.assertTrue(is_palindrome(""))
        self.assertTrue(is_palindrome("x"))


class TestCountVowels(unittest.TestCase):
    def test_small_and_capital_vowels(self):
        self.assertEqual(count_vowels("UIT University"), 6)

    def test_repeated_vowels(self):
        self.assertEqual(count_vowels("queue"), 4)

    def test_no_vowels(self):
        self.assertEqual(count_vowels("rhythm 123"), 0)

    def test_empty_string(self):
        self.assertEqual(count_vowels(""), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
