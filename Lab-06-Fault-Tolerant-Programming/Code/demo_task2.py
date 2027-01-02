"""Call every function in safe_math with good and bad inputs."""
import safe_math as sm

CASES = [
    ("safe_add", (7, 5)),
    ("safe_add", (1.5, "2")),
    ("safe_subtract", (10, 4.5)),
    ("safe_subtract", (None, 3)),
    ("safe_multiply", (6, 7)),
    ("safe_multiply", (1e-200, 1e-200)),
    ("safe_multiply", (1e200, 1e200)),
    ("safe_divide", (10, 2)),
    ("safe_divide", (10, 0)),
    ("safe_divide", ("ten", 2)),
    ("safe_floor_divide", (17, 5)),
    ("safe_floor_divide", (17, 0)),
    ("safe_modulo", (17, 5)),
    ("safe_modulo", (17, 0)),
    ("safe_power", (2, 10)),
    ("safe_power", (0, -1)),
    ("safe_power", (-8, 0.5)),
    ("safe_power", (10.0, 400)),
    ("safe_power", (10, 100000)),
    ("safe_power", (2.0, -2000)),
    ("safe_sqrt", (144,)),
    ("safe_sqrt", (-4,)),
    ("safe_sqrt", ("nine",)),
    ("safe_log", (100, 10)),
    ("safe_log", (-5,)),
    ("safe_log", (8, 1)),
    ("safe_factorial", (5,)),
    ("safe_factorial", (-3,)),
    ("safe_factorial", (4.5,)),
    ("safe_factorial", (100000,)),
    ("safe_reciprocal", (4,)),
    ("safe_reciprocal", (0,)),
    ("safe_average", ([80, 90, 100],)),
    ("safe_average", ([],)),
    ("safe_average", ([1, "x", 3],)),
    ("safe_average", ("12345",)),
]
for name, args in CASES:
    shown = ", ".join(repr(a) for a in args)
    print(f"{name}({shown}) -> {getattr(sm, name)(*args)}")
