"""Smart University Timetable Generator. Run this file to start the program."""

import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

import storage
from ai_page import AiPage
from pages import CoursePage, InstructorPage, RoomPage, SectionPage, SlotPage
from scheduler import Scheduler
from timetable_page import TimetablePage

DATA_FOLDER = Path(__file__).resolve().parent.parent / "data"
JSON_FILES = [("Timetable file", "*.json")]


class TimetableApp:
    def __init__(self, window):
        self.window = window
        self.saved = True
        window.title("Smart University Timetable Generator")
        window.geometry("1180x760")
        window.protocol("WM_DELETE_WINDOW", self.close)
        self.set_colors()

        self.data, self.timetable = storage.load_file(
            DATA_FOLDER / "sample_data.json"
        )

        book = ttk.Notebook(window)
        book.pack(fill="both", expand=True)
        self.pages = []
        for title, page_class in (
            ("Timetable", TimetablePage),
            ("Courses", CoursePage),
            ("Instructors", InstructorPage),
            ("Rooms", RoomPage),
            ("Sections", SectionPage),
            ("Days and Slots", SlotPage),
            ("AI Assistant", AiPage),
        ):
            page = page_class(book, self)
            book.add(page, text=title)
            self.pages.append(page)
        self.book = book
        self.refresh()

    def set_colors(self):
        """Use a simple light design."""
        self.window.configure(bg="white")
        style = ttk.Style()
        style.theme_use("clam")
        style.configure(".", background="white")
        style.configure("TButton", background="#E3F2FD", padding=5)
        style.map("TButton", background=[("active", "#BBDEFB")])
        style.configure("TNotebook.Tab", background="#ECEFF1", padding=(12, 5))
        style.map("TNotebook.Tab", background=[("selected", "white")])
        style.configure("Treeview", rowheight=26)
        style.configure("Treeview.Heading", background="#ECEFF1")
        style.map("TCombobox", fieldbackground=[("readonly", "white")])

    def refresh(self):
        for page in self.pages:
            page.refresh()

    def data_changed(self):
        """Show the new data on every page."""
        self.saved = False
        self.refresh()

    def generate(self):
        if self.timetable.classes and not messagebox.askyesno(
            "Generate", "Replace the present timetable with a new one?"
        ):
            return
        try:
            self.timetable = Scheduler(self.data).generate()
        except ValueError as error:
            messagebox.showerror("Generate", str(error))
        else:
            self.data_changed()

    def save(self):
        path = filedialog.asksaveasfilename(
            initialdir=DATA_FOLDER,
            initialfile="my_timetable.json",
            defaultextension=".json",
            filetypes=JSON_FILES,
        )
        if path:
            try:
                storage.save_file(path, self.data, self.timetable)
            except (ValueError, OSError) as error:
                messagebox.showerror("Save", str(error))
            else:
                self.saved = True
                messagebox.showinfo("Save", "The timetable was saved.")

    def open_file(self):
        if not self.can_leave():
            return
        path = filedialog.askopenfilename(
            initialdir=DATA_FOLDER, filetypes=JSON_FILES
        )
        if path:
            try:
                self.data, self.timetable = storage.load_file(path)
            except (ValueError, OSError) as error:
                messagebox.showerror("Open", str(error))
            else:
                self.saved = True
                self.refresh()

    def export(self):
        if not self.timetable.classes:
            messagebox.showerror("Export", "Generate a timetable first.")
            return
        path = filedialog.asksaveasfilename(
            initialdir=DATA_FOLDER,
            initialfile="timetable.csv",
            defaultextension=".csv",
            filetypes=[("CSV file", "*.csv")],
        )
        if path:
            try:
                storage.export_csv(path, self.data, self.timetable)
            except (ValueError, OSError) as error:
                messagebox.showerror("Export", str(error))
            else:
                messagebox.showinfo("Export", "The timetable was exported.")

    def can_leave(self):
        """Ask before unsaved changes are lost."""
        return self.saved or messagebox.askyesno(
            "Unsaved changes", "Continue without saving the changes?"
        )

    def close(self):
        if self.can_leave():
            self.window.destroy()


if __name__ == "__main__":
    root = tk.Tk()
    TimetableApp(root)
    root.mainloop()
