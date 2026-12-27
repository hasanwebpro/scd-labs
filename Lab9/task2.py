"""Task 2: string utilities."""


def reverse_string(s):
    result = ""
    for letter in s:
        result = letter + result
    return result


def is_palindrome(s):
    """Ignore capital letters, spaces and punctuation."""
    letters = "".join(ch for ch in s.lower() if ch.isalnum())
    return letters == reverse_string(letters)


def count_vowels(s):
    return sum(s.lower().count(vowel) for vowel in "aeiou")
