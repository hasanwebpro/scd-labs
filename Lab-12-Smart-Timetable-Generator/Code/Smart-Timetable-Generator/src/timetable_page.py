"""The page that shows the weekly timetable, and the edit window."""

import tkinter as tk
from tkinter import ttk

from timetable import ClassEntry

ALL = "All sections"
COLORS = ("#DCEBFB", "#DFF3E3", "#FFF1D6", "#F3E3F7", "#FDE2E2")


class TimetablePage(ttk.Frame):
    def __init__(self, parent, app):
        super().__init__(parent, padding=12)
        self.app = app

        # Buttons at the top
        buttons = ttk.Frame(self)
        buttons.pack(fill="x")
        for text, action in (
            ("Generate Timetable", app.generate),
            ("Open", app.open_file),
            ("Save", app.save),
            ("Export CSV", app.export),
        ):
            ttk.Button(buttons, text=text, command=action).pack(
                side="left", padx=(0, 6)
            )
        self.section = ttk.Combobox(buttons, state="readonly", width=16)
        self.section.set(ALL)
        self.section.pack(side="right")
        self.section.bind(
            "<<ComboboxSelected>>", lambda _event: self.refresh()
        )
        ttk.Label(buttons, text="Show:").pack(side="right", padx=6)

        # Valid or not valid
        self.status = ttk.Label(self, font=("TkDefaultFont", 11, "bold"))
        self.status.pack(anchor="w", pady=10)
        self.conflicts = tk.Text(
            self,
            height=6,
            wrap="word",
            bg="#FFF5F5",
            fg="#8B1A1A",
            relief="flat",
            padx=8,
            pady=6,
        )

        # The timetable can be scrolled if it has many time slots
        self.canvas = tk.Canvas(self, highlightthickness=0, bg="white")
        scroll = ttk.Scrollbar(self, command=self.canvas.yview)
        scroll.pack(side="right", fill="y")
        self.canvas.pack(side="left", fill="both", expand=True)
        self.grid_frame = tk.Frame(self.canvas, bg="white")
        window = self.canvas.create_window(
            0, 0, window=self.grid_frame, anchor="nw"
        )
        self.canvas.configure(yscrollcommand=scroll.set)
        self.canvas.bind(
            "<Configure>",
            lambda event: self.canvas.itemconfigure(window, width=event.width),
        )
        self.grid_frame.bind(
            "<Configure>",
            lambda _event: self.canvas.configure(
                scrollregion=self.canvas.bbox("all")
            ),
        )

    def refresh(self):
        self.section["values"] = [ALL] + list(self.app.data.sections)
        if self.section.get() not in self.section["values"]:
            self.section.set(ALL)
        self.show_status()
        self.show_grid()

    def show_status(self):
        """Tell the user if the timetable is valid."""
        self.conflicts.pack_forget()
        if not self.app.timetable.classes:
            self.status.configure(
                text="No timetable yet. Click Generate " "Timetable.",
                foreground="#555555",
            )
            return
        problems = self.app.timetable.find_conflicts(self.app.data)
        if not problems:
            self.status.configure(
                text="Valid timetable: no conflicts. Click a "
                "class to edit it.",
                foreground="#1B6E2E",
            )
            return
        self.status.configure(
            text=f"Not valid. Conflicts found: {len(problems)}",
            foreground="#B3261E",
        )
        self.conflicts.configure(state="normal")
        self.conflicts.delete("1.0", "end")
        self.conflicts.insert("1.0", "\n".join(problems))
        self.conflicts.configure(state="disabled")
        self.conflicts.pack(fill="x", pady=(0, 10), after=self.status)

    def show_grid(self):
        """Draw the days as columns and the time slots as rows."""
        for child in self.grid_frame.winfo_children():
            child.destroy()
        data = self.app.data
        for column, text in enumerate(["Time"] + data.days):
            tk.Label(
                self.grid_frame, text=text, bg="#37474F", fg="white", pady=6
            ).grid(row=0, column=column, sticky="ew", padx=1)
            self.grid_frame.columnconfigure(
                column,
                weight=1 if column else 0,
                uniform="day" if column else "",
            )
        for row, slot in enumerate(data.slots, start=1):
            tk.Label(self.grid_frame, text=slot, bg="white", padx=8).grid(
                row=row, column=0, sticky="n", pady=10
            )
            for column, day in enumerate(data.days, start=1):
                cell = tk.Frame(
                    self.grid_frame, bg="white", bd=1, relief="solid"
                )
                cell.grid(
                    row=row, column=column, sticky="nsew", padx=1, pady=1
                )
                self.fill_cell(cell, day, slot)

    def fill_cell(self, cell, day, slot):
        data, show = self.app.data, self.section.get()
        empty = True
        for index, entry in enumerate(self.app.timetable.classes):
            course = data.courses.get(entry.course_code)
            if (entry.day, entry.slot) != (day, slot) or course is None:
                continue
            if show not in (ALL, course.section):
                continue
            empty = False
            instructor = data.instructors.get(entry.instructor_id)
            name = instructor.name if instructor else entry.instructor_id
            color = COLORS[
                list(data.sections).index(course.section) % len(COLORS)
            ]
            tk.Button(
                cell,
                bg=color,
                relief="flat",
                cursor="hand2",
                text=f"{course.code} | {entry.room_no}\n{name}\n"
                f"{course.section}",
                command=lambda number=index: EditWindow(self.app, number),
            ).pack(fill="x", padx=2, pady=2)
        if empty:
            tk.Label(cell, text="Free", bg="white", fg="#767676").pack(pady=12)


class EditWindow(tk.Toplevel):
    """A small window to change one class."""

    def __init__(self, app, index):
        super().__init__(app.window)
        self.app, self.index = app, index
        self.entry = app.timetable.classes[index]
        course = app.data.courses[self.entry.course_code]
        self.title("Edit class")
        self.configure(padx=16, pady=14, bg="white")
        self.transient(app.window)  # stay above the main window
        tk.Label(
            self,
            text=f"{course.code}: {course.title} ({course.section})",
            font=("TkDefaultFont", 11, "bold"),
            bg="white",
        ).grid(row=0, column=0, columnspan=2, sticky="w", pady=(0, 10))

        # An instructor is permitted only if the course is assigned to them
        teachers = [
            person.instructor_id
            for person in app.data.instructors.values()
            if course.code in person.courses
        ]
        self.boxes = []
        for row, (label, choices, value) in enumerate(
            (
                ("Day", app.data.days, self.entry.day),
                ("Time", app.data.slots, self.entry.slot),
                ("Room", list(app.data.rooms), self.entry.room_no),
                ("Instructor", teachers, self.entry.instructor_id),
            ),
            start=1,
        ):
            tk.Label(self, text=label, bg="white").grid(
                row=row, column=0, sticky="w"
            )
            box = ttk.Combobox(
                self, values=choices, state="readonly", width=30
            )
            box.set(value)
            box.grid(row=row, column=1, sticky="w", pady=4)
            self.boxes.append(box)

        self.message = tk.Label(
            self, bg="white", fg="#B3261E", justify="left", wraplength=420
        )
        self.message.grid(row=5, column=0, columnspan=2, sticky="w", pady=8)
        buttons = ttk.Frame(self)
        buttons.grid(row=6, column=0, columnspan=2, sticky="e")
        ttk.Button(buttons, text="Cancel", command=self.destroy).pack(
            side="right", padx=(6, 0)
        )
        ttk.Button(buttons, text="Save Change", command=self.save).pack(
            side="right"
        )
        self.bind("<Escape>", lambda _event: self.destroy())
        self.bind("<Return>", lambda _event: self.save())

    def save(self):
        """Save the change only if it makes no conflict."""
        day, slot, room, instructor = [box.get() for box in self.boxes]
        new_class = ClassEntry(
            self.entry.course_code, instructor, room, day, slot
        )
        problems = self.app.timetable.change_class(
            self.index, new_class, self.app.data
        )
        if problems:
            self.message.configure(
                text="The change was not accepted:\n" + "\n".join(problems)
            )
        else:
            self.app.data_changed()
            self.destroy()
