from functools import reduce

marks = [45, 67, 32, 89, 50, 76, 41, 95, 60, 38]
print("Original Marks:", marks)

# Add 5 percent to each mark
curved_marks = list(map(lambda mark: round(mark * 1.05, 2), marks))
print("Curved Marks:", curved_marks)

# Keep only the passing marks (50 or more)
passing_marks = list(filter(lambda mark: mark >= 50, curved_marks))
print("Passing Marks:", passing_marks)

# Add all the marks, then divide by how many there are
total = reduce(lambda a, b: a + b, curved_marks)
average = total / len(curved_marks)
print("Average Mark:", round(average, 2))
