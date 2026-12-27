import unittest

from bank_account import BankAccount


class TestBankAccount(unittest.TestCase):
    def setUp(self):
        # Runs before every test, so each test gets its own new account
        self.account = BankAccount()

    def test_new_account_is_empty(self):
        self.assertEqual(self.account.get_balance(), 0)

    def test_deposits_are_added_together(self):
        self.account.deposit(1500)
        self.account.deposit(250)
        self.assertEqual(self.account.get_balance(), 1750)

    def test_withdraw_reduces_balance(self):
        self.account.deposit(1000)
        self.account.withdraw(400)
        self.assertEqual(self.account.get_balance(), 600)

    def test_whole_balance_can_be_withdrawn(self):
        self.account.deposit(1000)
        self.account.withdraw(1000)
        self.assertEqual(self.account.get_balance(), 0)

    def test_bad_deposits_are_rejected(self):
        self.account.deposit(1000)
        for amount in (0, -50):
            with self.subTest(amount=amount):
                with self.assertRaises(ValueError):
                    self.account.deposit(amount)
                self.assertEqual(self.account.get_balance(), 1000)

    def test_bad_withdrawals_are_rejected(self):
        self.account.deposit(1000)
        for amount in (0, -50, 1001):
            with self.subTest(amount=amount):
                with self.assertRaises(ValueError):
                    self.account.withdraw(amount)
                self.assertEqual(self.account.get_balance(), 1000)

    def test_two_accounts_are_separate(self):
        self.account.deposit(500)
        self.assertEqual(BankAccount().get_balance(), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
