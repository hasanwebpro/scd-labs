# Task 2: Sparse Matrix ADT using COO and CSR


class SparseMatrix:
    """Operations that are the same for COO and CSR."""

    def __init__(self, rows, columns):
        self.rows = rows
        self.columns = columns

    def transpose(self):
        # type(self) makes a new matrix of the same kind (COO or CSR)
        result = type(self)(self.columns, self.rows)
        for r in range(self.rows):
            for c in range(self.columns):
                result.set(c, r, self.get(r, c))
        return result

    def add(self, other):
        if self.rows != other.rows or self.columns != other.columns:
            raise ValueError("Matrices must have the same size")
        result = type(self)(self.rows, self.columns)
        for r in range(self.rows):
            for c in range(self.columns):
                result.set(r, c, self.get(r, c) + other.get(r, c))
        return result

    def to_dense(self):
        # Make a normal matrix that also shows the zeros
        dense = []
        for r in range(self.rows):
            row = []
            for c in range(self.columns):
                row.append(self.get(r, c))
            dense.append(row)
        return dense

    def non_zero_count(self):
        return len(self.values)


class COOMatrix(SparseMatrix):
    """COO keeps the row, column and value of each non-zero element."""

    def __init__(self, rows, columns):
        super().__init__(rows, columns)
        self.row_list = []
        self.column_list = []
        self.values = []

    def get(self, row, column):
        for i in range(len(self.values)):
            if self.row_list[i] == row and self.column_list[i] == column:
                return self.values[i]
        return 0  # not stored, so the value is zero

    def set(self, row, column, value):
        # Remove the old value, if there is one
        for i in range(len(self.values)):
            if self.row_list[i] == row and self.column_list[i] == column:
                del self.row_list[i]
                del self.column_list[i]
                del self.values[i]
                break
        # Store the new value only if it is not zero
        if value != 0:
            self.row_list.append(row)
            self.column_list.append(column)
            self.values.append(value)


class CSRMatrix(SparseMatrix):
    """CSR keeps the values row by row.
    Row r starts at row_start[r] and ends before row_start[r + 1]."""

    def __init__(self, rows, columns):
        super().__init__(rows, columns)
        self.values = []
        self.column_list = []
        self.row_start = [0] * (rows + 1)

    def get(self, row, column):
        # Search only inside the given row
        for i in range(self.row_start[row], self.row_start[row + 1]):
            if self.column_list[i] == column:
                return self.values[i]
        return 0

    def set(self, row, column, value):
        # Remove the old value, if there is one
        for i in range(self.row_start[row], self.row_start[row + 1]):
            if self.column_list[i] == column:
                del self.values[i]
                del self.column_list[i]
                self.move_rows(row, -1)
                break
        # Store the new value at the end of its row
        if value != 0:
            end = self.row_start[row + 1]
            self.values.insert(end, value)
            self.column_list.insert(end, column)
            self.move_rows(row, 1)

    def move_rows(self, row, step):
        # The rows after this one start one place later or earlier
        for r in range(row + 1, self.rows + 1):
            self.row_start[r] += step


def test_matrix(a, b):
    a.set(0, 0, 5)
    a.set(1, 2, 8)
    a.set(2, 1, 3)
    b.set(0, 0, 1)
    b.set(2, 2, 6)
    print("Matrix A:       ", a.to_dense())
    print("Matrix B:       ", b.to_dense())
    print("Element (1, 2): ", a.get(1, 2))
    print("Non-zero count: ", a.non_zero_count())
    print("Transpose of A: ", a.transpose().to_dense())
    print("A + B:          ", a.add(b).to_dense())


print("COO Matrix")
a = COOMatrix(3, 3)
test_matrix(a, COOMatrix(3, 3))
print("Rows:", a.row_list, " Columns:", a.column_list, " Values:", a.values)

print()
print("CSR Matrix")
a = CSRMatrix(3, 3)
test_matrix(a, CSRMatrix(3, 3))
print("Row start:", a.row_start, " Columns:", a.column_list, " Values:", a.values)
