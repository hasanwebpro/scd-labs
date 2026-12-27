"""Task 1: temperature converter."""

ABSOLUTE_ZERO_C = -273.15
ABSOLUTE_ZERO_F = -459.67


def to_celsius(fahrenheit):
    if fahrenheit < ABSOLUTE_ZERO_F:
        raise ValueError("Temperature is below absolute zero")
    return (fahrenheit - 32) / 1.8


def to_fahrenheit(celsius):
    if celsius < ABSOLUTE_ZERO_C:
        raise ValueError("Temperature is below absolute zero")
    return celsius * 1.8 + 32
