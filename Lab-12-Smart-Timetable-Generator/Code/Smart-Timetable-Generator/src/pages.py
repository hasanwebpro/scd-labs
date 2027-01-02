"""The pages where the user manages courses, instructors, rooms and slots."""

import tkinter as tk
from tkinter import messagebox, ttk

from classroom import LAB, LECTURE, Classroom
from course import Course, Section
from instructor import Instructor


def read_number(text, label):
    try:
        return int(text)
    except ValueError as error:
        raise ValueError(f"{label} must be a whole number.") from error


def split_list(text):
    """Change "A, B" into ["A", "B"]."""
    return [part.strip() for part in text.split(",") if part.strip()]


class ListPage(ttk.Frame):
    """A list with a form below it. The other pages are made from this page."""

    name = ""
    columns: tuple = ()

    def __init__(self, parent, app):
        super().__init__(parent, padding=12)
        self.app = app
        self.inputs = {}
        self.table = ttk.Treeview(
            self, columns=self.columns, show="headings", height=9
        )
        for column in self.columns:
            self.table.heading(column, text=column, anchor="w")
            self.table.column(column, width=300 if column == "Title" else 120)
        self.table.pack(fill="both", expand=True)
        self.table.bind("<<TreeviewSelect>>", self.row_selected)

        self.form = ttk.LabelFrame(
            self, text=f"{self.name} details", padding=10
        )
        self.form.pack(fill="x", pady=10)
        self.make_form()

        buttons = ttk.Frame(self)
        buttons.pack(fill="x")
        for text, action in (
            ("Add", self.add),
            ("Update", self.update_item),
            ("Remove", self.remove),
            ("Clear", self.clear),
        ):
            ttk.Button(buttons, text=text, command=action).pack(
                side="left", padx=(0, 6)
            )

    def add_input(self, label, choices=None):
        """Add one input box. If choices are given, it is a drop-down list."""
        place = len(self.inputs)
        row, column = place // 3 * 2, place % 3
        self.form.columnconfigure(column, weight=1)
        ttk.Label(self.form, text=label).grid(
            row=row, column=column, sticky="w", padx=5
        )
        if choices is None:
            box = ttk.Entry(self.form)
        else:
            box = ttk.Combobox(self.form, values=choices, state="readonly")
        box.grid(row=row + 1, column=column, sticky="ew", padx=5, pady=(0, 6))
        self.inputs[label] = box

    def value(self, label):
        return self.inputs[label].get().strip()

    def set_value(self, label, value):
        box = self.inputs[label]
        if isinstance(box, ttk.Combobox):
            box.set(value)
        else:
            box.delete(0, "end")
            box.insert(0, value)

    def clear(self):
        self.table.selection_remove(self.table.selection())
        for label in self.inputs:
            self.set_value(label, "")

    def refresh(self):
        """Show the latest data in the list."""
        self.table.delete(*self.table.get_children())
        for row in self.rows():
            self.table.insert("", "end", iid=row[0], values=row)

    def row_selected(self, _event):
        if self.table.selection():
            self.fill_form(self.items()[self.table.selection()[0]])

    def key(self):
        """The first input is the code of the item."""
        return self.value(self.columns[0])

    def add(self):
        if self.key() in self.items():
            messagebox.showerror(self.name, f"{self.key()} already exists.")
        else:
            self.save()

    def update_item(self):
        if self.key() not in self.items():
            messagebox.showerror(
                self.name, "Select an item from the list first."
            )
        else:
            self.save()

    def save(self):
        try:
            self.save_item()
        except ValueError as error:
            messagebox.showerror(self.name, str(error))
        else:
            self.app.data_changed()

    def remove(self):
        key = self.key()
        if key not in self.items():
            messagebox.showerror(
                self.name, "Select an item from the list first."
            )
        elif messagebox.askyesno(self.name, f"Remove {key}?"):
            try:
                self.remove_item(key)
            except ValueError as error:
                messagebox.showerror(self.name, str(error))
            else:
                self.clear()
                self.app.data_changed()

    # Each page below writes its own version of these functions.

    def make_form(self):
        raise NotImplementedError

    def items(self):
        raise NotImplementedError

    def rows(self):
        raise NotImplementedError

    def fill_form(self, item):
        raise NotImplementedError

    def save_item(self):
        raise NotImplementedError

    def remove_item(self, key):
        raise NotImplementedError


class CoursePage(ListPage):
    name = "Course"
    columns = (
        "Code",
        "Title",
        "Weekly classes",
        "Instructor",
        "Section",
        "Laboratory",
    )

    def make_form(self):
        self.add_input("Code")
        self.add_input("Title")
        self.add_input("Weekly classes")
        self.add_input("Instructor", [])
        self.add_input("Section", [])
        self.add_input("Laboratory", ["No", "Yes"])

    def items(self):
        return self.app.data.courses

    def rows(self):
        return [
            (
                item.code,
                item.title,
                item.sessions,
                item.instructor_id,
                item.section,
                "Yes" if item.needs_lab else "No",
            )
            for item in self.items().values()
        ]

    def refresh(self):
        super().refresh()
        self.inputs["Instructor"]["values"] = list(self.app.data.instructors)
        self.inputs["Section"]["values"] = list(self.app.data.sections)

    def fill_form(self, item):
        self.set_value("Code", item.code)
        self.set_value("Title", item.title)
        self.set_value("Weekly classes", item.sessions)
        self.set_value("Instructor", item.instructor_id)
        self.set_value("Section", item.section)
        self.set_value("Laboratory", "Yes" if item.needs_lab else "No")

    def save_item(self):
        self.app.data.save_course(
            Course(
                self.key(),
                self.value("Title"),
                read_number(self.value("Weekly classes"), "Weekly classes"),
                self.value("Instructor"),
                self.value("Section"),
                self.value("Laboratory") == "Yes",
            )
        )

    def remove_item(self, key):
        self.app.data.remove_course(key)
        # The classes of this course are also removed from the timetable
        self.app.timetable.classes = [
            entry
            for entry in self.app.timetable.classes
            if entry.course_code != key
        ]


class InstructorPage(ListPage):
    name = "Instructor"
    columns = ("ID", "Name", "Courses", "Available")

    def make_form(self):
        self.add_input("ID")
        self.add_input("Name")
        self.add_input("Courses (A, B)")
        ttk.Label(self.form, text="Available time slots").grid(
            row=2, column=0, sticky="w", padx=5
        )
        self.grid_frame = ttk.Frame(self.form)
        self.grid_frame.grid(row=3, column=0, columnspan=3, sticky="w", padx=5)
        self.checks = {}  # (day, slot): on or off

    def items(self):
        return self.app.data.instructors

    def rows(self):
        return [
            (
                item.instructor_id,
                item.name,
                ", ".join(item.courses),
                f"{sum(map(len, item.available.values()))} slots",
            )
            for item in self.items().values()
        ]

    def refresh(self):
        super().refresh()
        # Draw one check box for every day and time slot
        for child in self.grid_frame.winfo_children():
            child.destroy()
        self.checks = {}
        for column, slot in enumerate(self.app.data.slots, start=1):
            ttk.Label(self.grid_frame, text=slot).grid(
                row=0, column=column, padx=8
            )
        for row, day in enumerate(self.app.data.days, start=1):
            ttk.Label(self.grid_frame, text=day).grid(
                row=row, column=0, sticky="w"
            )
            for column, slot in enumerate(self.app.data.slots, start=1):
                self.checks[day, slot] = tk.BooleanVar(value=True)
                ttk.Checkbutton(
                    self.grid_frame, variable=self.checks[day, slot]
                ).grid(row=row, column=column)
        if self.key() in self.items():
            self.fill_form(self.items()[self.key()])

    def clear(self):
        super().clear()
        for check in self.checks.values():
            check.set(True)

    def fill_form(self, item):
        self.set_value("ID", item.instructor_id)
        self.set_value("Name", item.name)
        self.set_value("Courses (A, B)", ", ".join(item.courses))
        for (day, slot), check in self.checks.items():
            check.set(item.is_free(day, slot))

    def save_item(self):
        available = {
            day: [
                slot
                for slot in self.app.data.slots
                if self.checks[day, slot].get()
            ]
            for day in self.app.data.days
        }
        self.app.data.save_instructor(
            Instructor(
                self.key(),
                self.value("Name"),
                split_list(self.value("Courses (A, B)")),
                available,
            )
        )

    def remove_item(self, key):
        self.app.data.remove_instructor(key)


class RoomPage(ListPage):
    name = "Room"
    columns = ("Room", "Capacity", "Type")

    def make_form(self):
        self.add_input("Room")
        self.add_input("Capacity")
        self.add_input("Type", [LECTURE, LAB])

    def items(self):
        return self.app.data.rooms

    def rows(self):
        return [
            (item.room_no, item.capacity, item.room_type)
            for item in self.items().values()
        ]

    def fill_form(self, item):
        self.set_value("Room", item.room_no)
        self.set_value("Capacity", item.capacity)
        self.set_value("Type", item.room_type)

    def save_item(self):
        self.app.data.save_room(
            Classroom(
                self.key(),
                read_number(self.value("Capacity"), "Capacity"),
                self.value("Type"),
            )
        )

    def remove_item(self, key):
        self.app.data.remove_room(key)


class SectionPage(ListPage):
    name = "Section"
    columns = ("Section", "Students")

    def make_form(self):
        self.add_input("Section")
        self.add_input("Students")

    def items(self):
        return self.app.data.sections

    def rows(self):
        return [(item.name, item.size) for item in self.items().values()]

    def fill_form(self, item):
        self.set_value("Section", item.name)
        self.set_value("Students", item.size)

    def save_item(self):
        self.app.data.save_section(
            Section(
                self.key(), read_number(self.value("Students"), "Students")
            )
        )

    def remove_item(self, key):
        self.app.data.remove_section(key)


class SlotPage(ttk.Frame):
    """The page for working days and time slots."""

    def __init__(self, parent, app):
        super().__init__(parent, padding=12)
        self.app = app
        self.boxes = []
        for label in (
            "Working days, one in each line",
            "Time slots, one in each line (09:00-10:00)",
        ):
            ttk.Label(self, text=label).pack(anchor="w")
            box = tk.Text(self, height=8, width=40, font=("TkDefaultFont", 11))
            box.pack(anchor="w", pady=(4, 12))
            self.boxes.append(box)
        ttk.Button(self, text="Save days and slots", command=self.save).pack(
            anchor="w"
        )

    def refresh(self):
        for box, lines in zip(
            self.boxes, (self.app.data.days, self.app.data.slots)
        ):
            box.delete("1.0", "end")
            box.insert("1.0", "\n".join(lines))

    def save(self):
        days, slots = [
            [
                line.strip()
                for line in box.get("1.0", "end").split("\n")
                if line.strip()
            ]
            for box in self.boxes
        ]
        try:
            self.app.data.set_slots(days, slots)
        except ValueError as error:
            messagebox.showerror("Days and slots", str(error))
        else:
            self.app.data_changed()
