"""Task 2: Sparse Matrix ADT stored in two ways, COO and CSR."""
from abc import ABC, abstractmethod


class SparseMatrix(ABC):
    """What every sparse matrix can do. Subclasses decide how to store it."""

    def __init__(self, rows, columns):
        if rows < 1 or columns < 1:
            raise ValueError("A matrix needs at least one row and one column")
        self.rows = rows
        self.columns = columns

    @abstractmethod
    def set(self, row, column, value): ...

    @abstractmethod
    def get(self, row, column): ...

    @abstractmethod
    def items(self):
        """Give (row, column, value) for every non-zero element."""

    @abstractmethod
    def non_zero_count(self): ...

    def _check_position(self, row, column):
        if not (0 <= row < self.rows and 0 <= column < self.columns):
            raise IndexError(f"No position ({row}, {column}) in this matrix")

    # These only use the operations above, so both versions share them.
    def transpose(self):
        answer = type(self)(self.columns, self.rows)
        for row, column, value in self.items():
            answer.set(column, row, value)
        return answer

    def add(self, other):
        if (self.rows, self.columns) != (other.rows, other.columns):
            raise ValueError("Both matrices must have the same size to add them")
        answer = type(self)(self.rows, self.columns)
        for matrix in (self, other):
            for row, column, value in matrix.items():
                answer.set(row, column, answer.get(row, column) + value)
        return answer

    def to_dense(self):
        dense = [[0] * self.columns for _ in range(self.rows)]
        for row, column, value in self.items():
            dense[row][column] = value
        return dense


class COOMatrix(SparseMatrix):
    """Coordinate format: three lists holding row, column and value."""

    def __init__(self, rows, columns):
        super().__init__(rows, columns)
        self.row_list = []
        self.column_list = []
        self.value_list = []

    def _find(self, row, column):
        for i in range(len(self.value_list)):
            if self.row_list[i] == row and self.column_list[i] == column:
                return i
        return None

    def set(self, row, column, value):
        self._check_position(row, column)
        i = self._find(row, column)
        if i is not None and value != 0:
            self.value_list[i] = value
        elif i is not None:  # setting to 0 means: stop storing it
            for one_list in (self.row_list, self.column_list, self.value_list):
                del one_list[i]
        elif value != 0:
            self.row_list.append(row)
            self.column_list.append(column)
            self.value_list.append(value)

    def get(self, row, column):
        self._check_position(row, column)
        i = self._find(row, column)
        return 0 if i is None else self.value_list[i]

    def items(self):
        return list(zip(self.row_list, self.column_list, self.value_list))

    def non_zero_count(self):
        return len(self.value_list)


class CSRMatrix(SparseMatrix):
    """Compressed Sparse Row format.

    The values of row r are values[row_start[r] : row_start[r + 1]].
    """

    def __init__(self, rows, columns):
        super().__init__(rows, columns)
        self.values = []
        self.column_index = []
        self.row_start = [0] * (rows + 1)

    def _find(self, row, column):
        """Return (place, found) for this column inside its row."""
        place = self.row_start[row]
        end = self.row_start[row + 1]
        while place < end and self.column_index[place] < column:
            place += 1
        return place, place < end and self.column_index[place] == column

    def _shift_rows_after(self, row, amount):
        for r in range(row + 1, self.rows + 1):
            self.row_start[r] += amount

    def set(self, row, column, value):
        self._check_position(row, column)
        place, found = self._find(row, column)
        if found and value != 0:
            self.values[place] = value
        elif found:
            del self.values[place]
            del self.column_index[place]
            self._shift_rows_after(row, -1)
        elif value != 0:
            self.values.insert(place, value)
            self.column_index.insert(place, column)
            self._shift_rows_after(row, 1)

    def get(self, row, column):
        self._check_position(row, column)
        place, found = self._find(row, column)
        return self.values[place] if found else 0

    def items(self):
        result = []
        for row in range(self.rows):
            for i in range(self.row_start[row], self.row_start[row + 1]):
                result.append((row, self.column_index[i], self.values[i]))
        return result

    def non_zero_count(self):
        return len(self.values)


def show(title, matrix):
    print(title)
    for line in matrix.to_dense():
        print("  ", line)


if __name__ == "__main__":
    for matrix_type in (COOMatrix, CSRMatrix):
        print(f"===== {matrix_type.__name__} =====")
        a = matrix_type(3, 4)
        a.set(0, 1, 7)
        a.set(1, 3, 4)
        a.set(2, 0, 9)

        b = matrix_type(3, 4)
        b.set(0, 1, -7)  # cancels the 7 in A
        b.set(2, 2, 5)

        show("A:", a)
        if matrix_type is COOMatrix:
            print("Stored rows   :", a.row_list)
            print("Stored columns:", a.column_list)
            print("Stored values :", a.value_list)
        else:
            print("Stored values :", a.values)
            print("Column index  :", a.column_index)
            print("Row start     :", a.row_start)
        print("Element (1, 3):", a.get(1, 3))
        print("Non-zero count:", a.non_zero_count(), "out of", a.rows * a.columns)
        show("Transpose of A:", a.transpose())
        total = a.add(b)
        show("A + B:", total)
        print("Non-zero count of A + B:", total.non_zero_count())
        print()
