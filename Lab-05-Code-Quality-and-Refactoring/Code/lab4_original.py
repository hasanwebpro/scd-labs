from functools import reduce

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

marks = [45, 67, 32, 89, 50, 76, 41, 95, 60, 38]

print("Original Marks:", marks)

curved_marks = list(map(lambda mark: mark + 5, marks))
print("Curved Marks:", curved_marks)

passing_marks = list(filter(lambda mark: mark >= 50, curved_marks))
print("Passing Marks:", passing_marks)

total = reduce(lambda a, b: a + b, curved_marks)
average = total / len(curved_marks)
print("Average Mark:", average)

def flatten_list(nested_list):
    result = []
    for item in nested_list:
        if isinstance(item, list):
            result += flatten_list(item)
        else:
            result.append(item)
    return result

nested = [1, [2, [3, 4], 5]]
print(flatten_list(nested))
