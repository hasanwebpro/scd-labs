"""Task 2: a safe mathematical operations library.

Every function returns either the numeric result or a string that starts
with "Error:" so the caller never sees a crash.
"""
import functools
import math
from typing import Any, Callable, List, Union

Number = Union[int, float]
Result = Union[Number, str]

MAX_DIGITS = 4000      # largest integer result we are willing to build
FLOAT_LIMIT = 1.7e308  # about the largest float Python can hold


class MathError(Exception):
    """Raised inside the library for problems we describe ourselves."""


def safe_operation(func: Callable[..., Any]) -> Callable[..., Any]:
    """Turn every failure inside func into an "Error: ..." message."""
    @functools.wraps(func)
    def wrapper(*args: Any) -> Any:
        try:
            return func(*args)
        except MathError as error:
            return f"Error: {error}"
        except ZeroDivisionError:
            return "Error: Cannot divide by zero"
        except OverflowError:
            return "Error: Result is too large (overflow)"
        except TypeError:
            return "Error: Invalid input type, numbers are required"
        except ValueError:
            return "Error: Invalid operation for the given values"
    return wrapper


def _check_numbers(*values: Any) -> None:
    """Raise TypeError unless every value is an int or a float."""
    for value in values:
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise TypeError(f"{value!r} is not a number")
        if isinstance(value, float) and math.isnan(value):
            raise MathError("NaN is not a valid input")


def _check_range(result: Number, *operands: Number) -> Number:
    """Detect overflow and underflow in a finished calculation."""
    if isinstance(result, float):
        if math.isinf(result):
            raise OverflowError
        if result == 0.0 and operands and all(op != 0 for op in operands):
            raise MathError("Result is too small (underflow)")
    return result


@safe_operation
def safe_add(a: Number, b: Number) -> Result:
    """Return a + b."""
    _check_numbers(a, b)
    return _check_range(a + b)


@safe_operation
def safe_subtract(a: Number, b: Number) -> Result:
    """Return a - b."""
    _check_numbers(a, b)
    return _check_range(a - b)


@safe_operation
def safe_multiply(a: Number, b: Number) -> Result:
    """Return a * b."""
    _check_numbers(a, b)
    return _check_range(a * b, a, b)


@safe_operation
def safe_divide(a: Number, b: Number) -> Result:
    """Return a / b."""
    _check_numbers(a, b)
    return _check_range(a / b, a, b)


@safe_operation
def safe_floor_divide(a: Number, b: Number) -> Result:
    """Return a // b."""
    _check_numbers(a, b)
    return a // b


@safe_operation
def safe_modulo(a: Number, b: Number) -> Result:
    """Return a % b."""
    _check_numbers(a, b)
    if b == 0:
        raise MathError("Cannot take modulo by zero")
    return a % b


@safe_operation
def safe_power(base: Number, exponent: Number) -> Result:
    """Return base ** exponent."""
    _check_numbers(base, exponent)
    if base == 0 and exponent < 0:
        raise MathError("Zero cannot be raised to a negative power")
    if base < 0 and exponent != int(exponent):
        raise MathError("Negative number cannot have a fractional power")
    if abs(base) > 1 and exponent > 0:
        digits = exponent * math.log10(abs(base))
        if isinstance(base, int) and isinstance(exponent, int):
            if digits > MAX_DIGITS:
                raise MathError("Result is too large (overflow)")
        elif digits > math.log10(FLOAT_LIMIT):
            raise OverflowError
    return _check_range(base ** exponent, base)


@safe_operation
def safe_sqrt(value: Number) -> Result:
    """Return the square root of value."""
    _check_numbers(value)
    if value < 0:
        raise MathError("Cannot take square root of negative number")
    return math.sqrt(value)


@safe_operation
def safe_log(value: Number, base: Number = math.e) -> Result:
    """Return the logarithm of value in the given base."""
    _check_numbers(value, base)
    if value <= 0:
        raise MathError("Logarithm needs a number greater than zero")
    if base <= 0 or base == 1:
        raise MathError("Logarithm base must be positive and not 1")
    return math.log(value, base)


@safe_operation
def safe_factorial(value: int) -> Result:
    """Return value! for a whole number value."""
    _check_numbers(value)
    if value != int(value) or value < 0:
        raise MathError("Factorial needs a whole number of 0 or more")
    if value > 3000:
        raise MathError("Result is too large (overflow)")
    return math.factorial(int(value))


@safe_operation
def safe_reciprocal(value: Number) -> Result:
    """Return 1 / value."""
    _check_numbers(value)
    return _check_range(1 / value, value)


@safe_operation
def safe_average(values: List[Number]) -> Result:
    """Return the average of a list of numbers."""
    if not isinstance(values, (list, tuple)):
        raise TypeError("a list of numbers is required")
    if not values:
        raise MathError("Cannot average an empty list")
    _check_numbers(*values)
    return sum(values) / len(values)
