"""Task 2 (second part): Undo/Redo manager built on two stacks."""


class Stack:
    """Last in, first out. The end of the list is the top."""

    def __init__(self):
        self._items = []

    def push(self, item):
        self._items.append(item)

    def pop(self):
        if self.is_empty():
            raise IndexError("The stack is empty")
        return self._items.pop()

    def peek(self):
        if self.is_empty():
            raise IndexError("The stack is empty")
        return self._items[-1]

    def is_empty(self):
        return not self._items

    def clear(self):
        self._items.clear()


class TextEditor:
    """Every action is saved as ("write" or "delete", the text involved)."""

    def __init__(self):
        self.text = ""
        self._undo_stack = Stack()
        self._redo_stack = Stack()

    def _append(self, text):
        self.text += text

    def _cut(self, length):
        self.text = self.text[: len(self.text) - length]

    def _record(self, action, text):
        self._undo_stack.push((action, text))
        self._redo_stack.clear()  # after a new action there is nothing to redo

    def write(self, text):
        if text:
            self._append(text)
            self._record("write", text)

    def delete(self, n_chars):
        if n_chars < 0:
            raise ValueError("Cannot delete a negative number of characters")
        n_chars = min(n_chars, len(self.text))
        if n_chars:
            removed = self.text[-n_chars:]
            self._cut(n_chars)
            self._record("delete", removed)

    def undo(self):
        """Reverse the last action. Returns False if there is none."""
        if self._undo_stack.is_empty():
            return False
        action, text = self._undo_stack.pop()
        if action == "write":
            self._cut(len(text))
        else:
            self._append(text)
        self._redo_stack.push((action, text))
        return True

    def redo(self):
        """Repeat the last undone action. Returns False if there is none."""
        if self._redo_stack.is_empty():
            return False
        action, text = self._redo_stack.pop()
        if action == "write":
            self._append(text)
        else:
            self._cut(len(text))
        self._undo_stack.push((action, text))
        return True


if __name__ == "__main__":
    editor = TextEditor()

    def step(label, result=None):
        note = "  (nothing to do)" if result is False else ""
        print(f"{label:<20} -> '{editor.text}'{note}")

    step("start")
    step("write 'Software'", editor.write("Software"))
    step("write ' Lab 8'", editor.write(" Lab 8"))
    step("delete 2", editor.delete(2))
    step("undo", editor.undo())
    step("undo", editor.undo())
    step("redo", editor.redo())
    step("write '!'", editor.write("!"))
    step("redo", editor.redo())
    step("undo", editor.undo())
    step("undo", editor.undo())
    step("undo", editor.undo())
    step("undo", editor.undo())
