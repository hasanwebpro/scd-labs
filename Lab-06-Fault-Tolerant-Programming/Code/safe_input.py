"""Task 1: safely read a non-negative integer from the user."""
from typing import Callable

MAX_ATTEMPTS = 3


class TooManyAttemptsError(Exception):
    """Raised when the user fails to enter a valid number in time."""


def validate_integer(text: str) -> int:
    """Convert text to a non-negative integer or raise ValueError."""
    text = text.strip()
    if not text:
        raise ValueError("Input is empty. Please type a whole number.")
    try:
        number = int(text)
    except ValueError:
        raise ValueError(
            f"'{text}' is not a whole number. Letters, symbols and "
            "decimals are not allowed."
        ) from None
    if number < 0:
        raise ValueError(f"{number} is negative. Please enter 0 or more.")
    return number


def read_integer(prompt: str = "Enter a non-negative integer: ",
                 attempts: int = MAX_ATTEMPTS,
                 ask: Callable[[str], str] = input) -> int:
    """Ask for an integer, retrying up to `attempts` times."""
    for attempt in range(1, attempts + 1):
        try:
            return validate_integer(ask(prompt))
        except ValueError as error:
            remaining = attempts - attempt
            print(f"  Error: {error}")
            if remaining:
                print(f"  Attempts left: {remaining}")
    raise TooManyAttemptsError(
        f"No valid number entered after {attempts} attempts."
    )


def main() -> None:
    """Run the interactive version of the task."""
    try:
        value = read_integer()
        print(f"You entered: {value}")
    except TooManyAttemptsError as error:
        print(f"Stopped: {error}")


if __name__ == "__main__":
    main()
