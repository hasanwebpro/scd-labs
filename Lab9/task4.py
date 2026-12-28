# Task 4: shopping cart


class ShoppingCart:
    def __init__(self):
        self.prices = {}      # product name and its price
        self.quantities = {}  # product name and its quantity
        self.discount = 0     # discount in percent

    def add_item(self, name, price, quantity):
        if price <= 0:
            raise ValueError("Price must be positive")
        if quantity <= 0:
            raise ValueError("Quantity must be greater than zero")
        self.prices[name] = price
        if name in self.quantities:
            self.quantities[name] += quantity  # same product again
        else:
            self.quantities[name] = quantity

    def remove_item(self, name):
        if name not in self.prices:
            raise KeyError("Product is not in the cart")
        del self.prices[name]
        del self.quantities[name]

    def apply_discount(self, percentage):
        if percentage < 0 or percentage > 100:
            raise ValueError("Discount must be between 0 and 100")
        self.discount = percentage

    def get_item_count(self):
        return sum(self.quantities.values())

    def get_total(self):
        total = 0
        for name, price in self.prices.items():
            total += price * self.quantities[name]
        return total - total * self.discount / 100
