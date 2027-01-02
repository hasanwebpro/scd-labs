# Task 2: string utilities


def reverse_string(s):
    result = ""
    for letter in s:
        result = letter + result  # put each letter in front
    return result


def is_palindrome(s):
    # Ignore spaces and capital letters
    s = s.replace(" ", "").lower()
    return s == reverse_string(s)


def count_vowels(s):
    count = 0
    for letter in s.lower():
        if letter in "aeiou":
            count += 1
    return count
