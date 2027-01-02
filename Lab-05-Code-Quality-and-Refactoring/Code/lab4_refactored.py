"""Lab 4 functional programming exercises, refactored for code quality."""
from functools import reduce
from operator import add
from typing import Any, Callable, Dict, List, Sequence

CURVE_POINTS = 5
PASSING_MARK = 50
STUDENT_MARKS = [45, 67, 32, 89, 50, 76, 41, 95, 60, 38]


def process_list(func: Callable[[float], float],
                 numbers: Sequence[float]) -> List[float]:
    """Apply func to every element of numbers and return the new list."""
    return [func(number) for number in numbers]


def square(number: float) -> float:
    """Return the square of number."""
    return number * number


def cube(number: float) -> float:
    """Return the cube of number."""
    return number * number * number


def double(number: float) -> float:
    """Return number multiplied by 2."""
    return number * 2


def triple(number: float) -> float:
    """Return number multiplied by 3."""
    return number * 3


def increment(number: float) -> float:
    """Return number plus 1."""
    return number + 1


def half(number: float) -> float:
    """Return number divided by 2."""
    return number / 2


def flatten_list(nested_list: List[Any]) -> List[Any]:
    """Recursively flatten a nested list into a single flat list."""
    flat: List[Any] = []
    for item in nested_list:
        if isinstance(item, list):
            flat += flatten_list(item)
        else:
            flat.append(item)
    return flat


def curve_marks(marks: List[int]) -> List[int]:
    """Add the curve points to every mark."""
    return list(map(lambda mark: mark + CURVE_POINTS, marks))


def passing_only(marks: List[int]) -> List[int]:
    """Keep only the marks that are at or above the passing mark."""
    return list(filter(lambda mark: mark >= PASSING_MARK, marks))


def average_mark(marks: List[int]) -> float:
    """Return the average of marks using reduce."""
    return reduce(add, marks) / len(marks)


def show_process_list() -> None:
    """Task 1: apply each function to the sample data and print it."""
    numbers = [1, 2, 3, 4, 5]
    operations: Dict[str, Callable[[float], float]] = {
        "square": square,
        "cube": cube,
        "double": double,
        "triple": triple,
        "increment": increment,
        "half": half,
    }
    for operation in operations.values():
        print(process_list(operation, numbers))


def show_marks_pipeline() -> None:
    """Task 2: curve, filter and average the student marks."""
    print("Original Marks:", STUDENT_MARKS)
    curved = curve_marks(STUDENT_MARKS)
    print("Curved Marks:", curved)
    print("Passing Marks:", passing_only(curved))
    print("Average Mark:", average_mark(curved))


def show_flatten_list() -> None:
    """Task 3: flatten a sample nested list."""
    print(flatten_list([1, [2, [3, 4], 5]]))


def main() -> None:
    """Run all three tasks."""
    show_process_list()
    show_marks_pipeline()
    show_flatten_list()


if __name__ == "__main__":
    main()
