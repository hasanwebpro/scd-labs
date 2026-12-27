"""Task 3: bank account."""


class BankAccount:
    def __init__(self):
        self._balance = 0

    def get_balance(self):
        return self._balance

    def deposit(self, amount):
        self._check_amount(amount)
        self._balance += amount

    def withdraw(self, amount):
        self._check_amount(amount)
        if amount > self._balance:
            raise ValueError("Not enough balance")
        self._balance -= amount

    @staticmethod
    def _check_amount(amount):
        if amount <= 0:
            raise ValueError("Amount must be positive")
