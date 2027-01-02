import unittest
from task4 import ShoppingCart


class TestShoppingCart(unittest.TestCase):

    def setUp(self):
        # Every test starts with 2 books and 4 pens (total price 1200)
        self.cart = ShoppingCart()
        self.cart.add_item("Book", 500, 2)
        self.cart.add_item("Pen", 50, 4)

    def test_total(self):
        self.assertEqual(self.cart.get_total(), 1200)

    def test_item_count(self):
        self.assertEqual(self.cart.get_item_count(), 6)

    def test_add_same_product_again(self):
        self.cart.add_item("Pen", 50, 1)
        self.assertEqual(self.cart.get_item_count(), 7)
        self.assertEqual(self.cart.get_total(), 1250)

    def test_remove_item(self):
        self.cart.remove_item("Book")
        self.assertEqual(self.cart.get_total(), 200)

    def test_remove_missing_item(self):
        with self.assertRaises(KeyError):
            self.cart.remove_item("Bag")

    def test_discount(self):
        self.cart.apply_discount(10)
        self.assertEqual(self.cart.get_total(), 1080)

    # Edge cases: 0% and 100% are allowed
    def test_discount_limits(self):
        self.cart.apply_discount(0)
        self.assertEqual(self.cart.get_total(), 1200)
        self.cart.apply_discount(100)
        self.assertEqual(self.cart.get_total(), 0)

    def test_wrong_discount(self):
        with self.assertRaises(ValueError):
            self.cart.apply_discount(-1)
        with self.assertRaises(ValueError):
            self.cart.apply_discount(101)

    def test_wrong_price_and_quantity(self):
        with self.assertRaises(ValueError):
            self.cart.add_item("Bag", 0, 1)
        with self.assertRaises(ValueError):
            self.cart.add_item("Bag", 900, 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
