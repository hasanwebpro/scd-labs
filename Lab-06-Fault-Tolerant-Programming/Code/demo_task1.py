"""Run safe_input with scripted keyboard input so the typing is visible."""
from safe_input import TooManyAttemptsError, read_integer


def scripted(*typed):
    """Return an input() replacement that echoes what was 'typed'."""
    values = iter(typed)

    def ask(prompt):
        value = next(values)
        print(f"{prompt}{value}")
        return value
    return ask


RUNS = [
    ("Test 1: valid on the first try", ["25"]),
    ("Test 2: text, negative, then valid", ["abc", "-7", "42"]),
    ("Test 3: decimal, empty, then zero", ["3.5", "", "0"]),
    ("Test 4: three invalid inputs", ["hello", "-1", "12.9"]),
]
for title, typed in RUNS:
    print(f"\n{title}")
    try:
        print("Result:", read_integer(ask=scripted(*typed)))
    except TooManyAttemptsError as error:
        print("Stopped:", error)
