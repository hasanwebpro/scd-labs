# Task 2 (Part 2): Undo/Redo manager using two stacks


class Stack:
    """The last item added is the first item removed."""

    def __init__(self):
        self.items = []

    def push(self, item):
        self.items.append(item)

    def pop(self):
        return self.items.pop()

    def is_empty(self):
        return len(self.items) == 0


class TextEditor:
    def __init__(self):
        self.text = ""
        self.undo_stack = Stack()
        self.redo_stack = Stack()

    def write(self, new_text):
        self.undo_stack.push(self.text)  # save the old text for undo
        self.redo_stack = Stack()        # a new action clears redo
        self.text = self.text + new_text

    def delete(self, n_chars):
        self.undo_stack.push(self.text)
        self.redo_stack = Stack()
        keep = max(0, len(self.text) - n_chars)  # never less than zero
        self.text = self.text[:keep]

    def undo(self):
        if self.undo_stack.is_empty():
            print("Nothing to undo")
            return
        self.redo_stack.push(self.text)    # save the text for redo
        self.text = self.undo_stack.pop()  # go back to the old text

    def redo(self):
        if self.redo_stack.is_empty():
            print("Nothing to redo")
            return
        self.undo_stack.push(self.text)
        self.text = self.redo_stack.pop()


editor = TextEditor()

editor.write("Hello")
print("Write Hello:  ", editor.text)

editor.write(" World")
print("Write World:  ", editor.text)

editor.delete(3)
print("Delete 3:     ", editor.text)

editor.undo()
print("Undo:         ", editor.text)

editor.undo()
print("Undo:         ", editor.text)

editor.redo()
print("Redo:         ", editor.text)

editor.redo()
print("Redo:         ", editor.text)

editor.redo()
