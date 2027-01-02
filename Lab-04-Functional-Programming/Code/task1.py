def process_list(func, data):
    return [func(x) for x in data]


def square(x):
    return x * x


def cube(x):
    return x * x * x


def double(x):
    return x * 2


def triple(x):
    return x * 3


def increment(x):
    return x + 1


def half(x):
    return x / 2


data = [1, 2, 3, 4, 5]

print(process_list(square, data))
print(process_list(cube, data))
print(process_list(double, data))
print(process_list(triple, data))
print(process_list(increment, data))
print(process_list(half, data))
