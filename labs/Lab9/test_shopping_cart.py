import unittest

from shopping_cart import ShoppingCart


class TestShoppingCart(unittest.TestCase):
    def setUp(self):
        self.cart = ShoppingCart()

    def fill_cart(self):
        self.cart.add_item("Notebook", 200, 3)
        self.cart.add_item("Pen", 50, 4)  # full price is now 800

    def test_new_cart_is_empty(self):
        self.assertEqual(self.cart.get_total(), 0)
        self.assertEqual(self.cart.get_item_count(), 0)

    def test_total_and_count(self):
        self.fill_cart()
        self.assertEqual(self.cart.get_total(), 800)
        self.assertEqual(self.cart.get_item_count(), 7)

    def test_same_product_updates_quantity(self):
        self.fill_cart()
        self.cart.add_item("Pen", 50, 2)
        self.assertEqual(self.cart.get_item_count(), 9)
        self.assertEqual(self.cart.get_total(), 900)

    def test_same_product_uses_newest_price(self):
        self.cart.add_item("Pen", 50, 1)
        self.cart.add_item("Pen", 60, 1)
        self.assertEqual(self.cart.get_total(), 120)

    def test_bad_price_or_quantity_is_rejected(self):
        for price, quantity in ((0, 1), (-10, 1), (10, 0), (10, -1)):
            with self.subTest(price=price, quantity=quantity):
                with self.assertRaises(ValueError):
                    self.cart.add_item("Pen", price, quantity)
                self.assertEqual(self.cart.get_item_count(), 0)

    def test_remove_item(self):
        self.fill_cart()
        self.cart.remove_item("Notebook")
        self.assertEqual(self.cart.get_total(), 200)

    def test_remove_missing_item(self):
        self.fill_cart()
        with self.assertRaises(KeyError):
            self.cart.remove_item("Eraser")
        self.assertEqual(self.cart.get_item_count(), 7)

    def test_discount(self):
        self.fill_cart()
        for percentage, expected in ((0, 800), (25, 600), (100, 0)):
            with self.subTest(percentage=percentage):
                self.cart.apply_discount(percentage)
                self.assertEqual(self.cart.get_total(), expected)

    def test_discount_also_covers_items_added_later(self):
        self.cart.apply_discount(50)
        self.fill_cart()
        self.assertEqual(self.cart.get_total(), 400)

    def test_bad_discount_is_rejected(self):
        self.fill_cart()
        for percentage in (-1, 101):
            with self.subTest(percentage=percentage):
                with self.assertRaises(ValueError):
                    self.cart.apply_discount(percentage)
                self.assertEqual(self.cart.get_total(), 800)


if __name__ == "__main__":
    unittest.main(verbosity=2)
