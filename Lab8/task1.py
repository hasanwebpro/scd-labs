"""Task 1: Matrix ADT."""


class Matrix:
    """A rows x columns grid of numbers. Positions start at 0."""

    # Creator
    def __init__(self, rows, columns, fill_value=0):
        if rows < 1 or columns < 1:
            raise ValueError("A matrix needs at least one row and one column")
        self.rows = rows
        self.columns = columns
        self._grid = [[fill_value] * columns for _ in range(rows)]

    def _check_position(self, row, column):
        if not (0 <= row < self.rows and 0 <= column < self.columns):
            raise IndexError(f"No position ({row}, {column}) in this matrix")

    # Observers
    def get(self, row, column):
        self._check_position(row, column)
        return self._grid[row][column]

    def display(self):
        width = max(len(str(value)) for line in self._grid for value in line)
        for line in self._grid:
            print("[ " + "  ".join(str(value).rjust(width) for value in line) + " ]")

    # Mutator
    def set(self, row, column, value):
        self._check_position(row, column)
        self._grid[row][column] = value

    # Producers: each returns a new Matrix and leaves the old ones alone
    def add(self, other):
        if (self.rows, self.columns) != (other.rows, other.columns):
            raise ValueError("Both matrices must have the same size to add them")
        answer = Matrix(self.rows, self.columns)
        for r in range(self.rows):
            for c in range(self.columns):
                answer.set(r, c, self.get(r, c) + other.get(r, c))
        return answer

    def multiply(self, other):
        if self.columns != other.rows:
            raise ValueError("Columns of the first must equal rows of the second")
        answer = Matrix(self.rows, other.columns)
        for r in range(self.rows):
            for c in range(other.columns):
                total = 0
                for k in range(self.columns):
                    total += self.get(r, k) * other.get(k, c)
                answer.set(r, c, total)
        return answer

    def transpose(self):
        answer = Matrix(self.columns, self.rows)
        for r in range(self.rows):
            for c in range(self.columns):
                answer.set(c, r, self.get(r, c))
        return answer


def fill(matrix, numbers):
    """Put numbers into the matrix row by row."""
    for position, number in enumerate(numbers):
        matrix.set(position // matrix.columns, position % matrix.columns, number)
    return matrix


if __name__ == "__main__":
    a = fill(Matrix(2, 3), [1, 2, 3, 4, 5, 6])
    b = Matrix(2, 3, fill_value=10)

    print("A =")
    a.display()
    print("B =")
    b.display()
    print("A + B =")
    a.add(b).display()
    print("Transpose of A =")
    a.transpose().display()
    print("A x transpose of A =")
    a.multiply(a.transpose()).display()

    try:
        a.multiply(b)
    except ValueError as error:
        print("A x B is not possible:", error)
