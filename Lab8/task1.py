# Task 1: Matrix ADT


class Matrix:
    def __init__(self, rows, columns, fill_value=0):
        # The matrix is stored as a list of rows
        self.rows = rows
        self.columns = columns
        self.data = []
        for _ in range(rows):
            self.data.append([fill_value] * columns)

    def get(self, row, column):
        return self.data[row][column]

    def set(self, row, column, value):
        self.data[row][column] = value

    def add(self, other):
        # Both matrices must have the same size
        if self.rows != other.rows or self.columns != other.columns:
            raise ValueError("Matrices must have the same size")
        result = Matrix(self.rows, self.columns)
        for r in range(self.rows):
            for c in range(self.columns):
                result.set(r, c, self.get(r, c) + other.get(r, c))
        return result

    def multiply(self, other):
        # Columns of the first must equal rows of the second
        if self.columns != other.rows:
            raise ValueError("These matrices cannot be multiplied")
        result = Matrix(self.rows, other.columns)
        for r in range(self.rows):
            for c in range(other.columns):
                total = 0
                for k in range(self.columns):
                    total += self.get(r, k) * other.get(k, c)
                result.set(r, c, total)
        return result

    def transpose(self):
        # Rows become columns
        result = Matrix(self.columns, self.rows)
        for r in range(self.rows):
            for c in range(self.columns):
                result.set(c, r, self.get(r, c))
        return result

    def display(self):
        for row in self.data:
            print(row)


# Matrix A
a = Matrix(2, 2)
a.set(0, 0, 1)
a.set(0, 1, 2)
a.set(1, 0, 3)
a.set(1, 1, 4)

# Matrix B, where every value is 5
b = Matrix(2, 2, 5)

print("Matrix A:")
a.display()
print("Matrix B:")
b.display()
print("A + B:")
a.add(b).display()
print("A x B:")
a.multiply(b).display()
print("Transpose of A:")
a.transpose().display()
