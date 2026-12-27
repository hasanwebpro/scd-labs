# Lab 8: Abstract Data Types (ADTs)

**Objective:** understand abstract data types and implement them in Python.

An ADT says **what** operations a type has, not **how** they work inside. The operations are of four kinds:

| Kind | Meaning | Example in this lab |
|---|---|---|
| Creator | makes a new object | `Matrix(2, 3)` |
| Producer | makes a new object from old ones | `a.add(b)` |
| Observer | reads without changing anything | `a.get(0, 1)` |
| Mutator | changes the object | `a.set(0, 1, 5)` |

## How to run

You need Python 3.7 or newer. Open this folder in a terminal and run:

```bash
python task1_matrix.py
python task2_sparse_matrix.py
python task3_undo_redo.py
```

## Tasks

### Task 1: Matrix ADT (`task1_matrix.py`)

The matrix is stored as a list of rows. `add` needs two matrices of the same size. `multiply` needs the columns of the first to equal the rows of the second. Wrong sizes raise a `ValueError`. `add`, `multiply` and `transpose` return a new matrix and do not change the original.

> 📷 **Screenshot 1:** _add my own screenshot here_

### Task 2: Sparse Matrix ADT (`task2_sparse_matrix.py`)

A sparse matrix is mostly zeros, so only the non-zero values are stored. `SparseMatrix` is the abstract class and there are two ways of storing the data:

- **COO** keeps three lists: row, column and value. It is simple and easy to add to.
- **CSR** keeps the values row by row, their column numbers, and `row_start`, which tells where each row begins. Finding one row is fast because only that part is searched.

For example, `row_start = [0, 1, 2, 3]` means that row 0 uses value 0, row 1 uses value 1 and row 2 uses value 2. Setting an element to 0 removes it from storage.

`transpose`, `add` and `to_dense` are written once in the abstract class, because they only need the basic operations. This is the benefit of an ADT: the same code works with both kinds of storage.

> 📷 **Screenshot 2:** _add my own screenshot here_

### Task 2 (second part): Undo/Redo (`task3_undo_redo.py`)

A stack is last in, first out, which is the order that undo needs. Each action is saved with its text, so a deleted piece can be put back.

- `undo()` takes the last action from the undo stack, reverses it and moves it to the redo stack.
- `redo()` does the opposite.
- A new `write` or `delete` clears the redo stack, as in a normal text editor.

> 📷 **Screenshot 3:** _add my own screenshot here_

## Adding the screenshots

1. Switch VS Code to light mode: press `Ctrl+K`, then `Ctrl+T`, and choose **Light Modern**.
2. Run each file yourself and take a screenshot of the code and the terminal (`Win+Shift+S`).
3. Save the pictures in a `screenshots` folder here, for example `screenshots/task1.png`.
4. Replace each 📷 line above with `![Task 1](screenshots/task1.png)`.
