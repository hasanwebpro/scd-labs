import unittest
from task3 import BankAccount


class TestBankAccount(unittest.TestCase):

    def setUp(self):
        # Runs before every test and makes a new account
        self.account = BankAccount()

    def test_starts_with_zero(self):
        self.assertEqual(self.account.get_balance(), 0)

    def test_deposit(self):
        self.account.deposit(1000)
        self.assertEqual(self.account.get_balance(), 1000)

    def test_withdraw(self):
        self.account.deposit(1000)
        self.account.withdraw(400)
        self.assertEqual(self.account.get_balance(), 600)

    # Wrong transactions must not change the balance
    def test_wrong_deposit(self):
        with self.assertRaises(ValueError):
            self.account.deposit(-50)
        with self.assertRaises(ValueError):
            self.account.deposit(0)
        self.assertEqual(self.account.get_balance(), 0)

    def test_wrong_withdraw(self):
        self.account.deposit(1000)
        with self.assertRaises(ValueError):
            self.account.withdraw(-50)
        with self.assertRaises(ValueError):
            self.account.withdraw(0)
        self.assertEqual(self.account.get_balance(), 1000)

    def test_withdraw_more_than_balance(self):
        self.account.deposit(1000)
        with self.assertRaises(ValueError):
            self.account.withdraw(1500)
        self.assertEqual(self.account.get_balance(), 1000)


if __name__ == "__main__":
    unittest.main(verbosity=2)
