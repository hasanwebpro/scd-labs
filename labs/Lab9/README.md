# Lab 9: Test-Driven Development and Unit Testing

**Objective:** study test-driven development (TDD) and unit testing in Python with `unittest`.

TDD repeats three steps:

1. **Red:** write a test for something the code cannot do yet, and see it fail.
2. **Green:** write just enough code to make the test pass.
3. **Refactor:** clean up the code while the tests still pass.

To see the red step, change one line in a code file, such as `<=` to `<` in `bank_account.py`, and run its tests. Then change it back.

## How to run

You need Python 3.7 or newer. Open this folder in a terminal and run:

```bash
python test_temperature.py
python test_string_utils.py
python test_bank_account.py
python test_shopping_cart.py
```

Or run all the tests together with `python -m unittest`.

## Tasks

### Task 1: Temperature converter (`temperature.py`)

The edge cases are -40 (the same in both units), absolute zero, and anything below absolute zero, which raises a `ValueError`. The tests use `assertAlmostEqual` because decimal calculations can have tiny rounding errors.

> 📷 **Screenshot 1:** _add my own screenshot here_

### Task 2: String utilities (`string_utils.py`)

`is_palindrome` ignores capital letters, spaces and punctuation. The tests also cover empty strings and strings without vowels.

> 📷 **Screenshot 2:** _add my own screenshot here_

### Task 3: BankAccount (`bank_account.py`)

Zero or negative amounts, and withdrawals larger than the balance, raise a `ValueError`. The check happens before the balance is touched, so an invalid transaction never changes it. `setUp()` gives every test a new account.

> 📷 **Screenshot 3:** _add my own screenshot here_

### Task 4: ShoppingCart (`shopping_cart.py`)

- Adding the same product again increases its quantity and uses the newest price.
- Removing a product that is not in the cart raises a `KeyError`.
- The discount must be from 0 to 100. It applies to the whole cart, and a new discount replaces the old one.

> 📷 **Screenshot 4:** _add my own screenshot here_

## Adding the screenshots

1. Switch VS Code to light mode: press `Ctrl+K`, then `Ctrl+T`, and choose **Light Modern**.
2. Run each file yourself and take a screenshot of the code and the terminal (`Win+Shift+S`).
3. Save the pictures in a `screenshots` folder here, for example `screenshots/task1.png`.
4. Replace each 📷 line above with `![Task 1](screenshots/task1.png)`.
