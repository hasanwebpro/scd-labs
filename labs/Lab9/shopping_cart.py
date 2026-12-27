"""Task 4: shopping cart."""


class ShoppingCart:
    def __init__(self):
        self._prices = {}
        self._quantities = {}
        self._discount = 0

    def add_item(self, name, price, quantity):
        if price <= 0:
            raise ValueError("Price must be positive")
        if quantity <= 0:
            raise ValueError("Quantity must be greater than zero")
        # Same product again: add to its quantity and use the newest price
        self._prices[name] = price
        self._quantities[name] = self._quantities.get(name, 0) + quantity

    def remove_item(self, name):
        if name not in self._prices:
            raise KeyError(f"{name} is not in the cart")
        del self._prices[name]
        del self._quantities[name]

    def apply_discount(self, percentage):
        """Set the discount. A new discount replaces the old one."""
        if not 0 <= percentage <= 100:
            raise ValueError("Discount must be between 0 and 100")
        self._discount = percentage

    def get_item_count(self):
        return sum(self._quantities.values())

    def get_total(self):
        full_price = sum(
            price * self._quantities[name] for name, price in self._prices.items()
        )
        return full_price * (100 - self._discount) / 100
