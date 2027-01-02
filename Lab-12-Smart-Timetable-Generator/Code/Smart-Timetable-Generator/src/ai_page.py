"""The page of the AI Timetable Assistant."""

import tkinter as tk
from tkinter import messagebox, ttk

from ai_assistant import AiAssistant


class AiPage(ttk.Frame):
    def __init__(self, parent, app):
        super().__init__(parent, padding=12)
        self.app = app
        self.suggestion = None

        ttk.Label(self, text="Step 1: Write your request").pack(anchor="w")
        row = ttk.Frame(self)
        row.pack(fill="x", pady=(4, 10))
        self.request = ttk.Entry(row)
        self.request.pack(side="left", fill="x", expand=True)
        self.request.bind("<Return>", lambda _event: self.make_prompt())
        ttk.Button(
            row, text="Make and Copy Prompt", command=self.make_prompt
        ).pack(side="left", padx=(6, 0))

        ttk.Label(self, text="Step 2: Paste this prompt in an AI tool").pack(
            anchor="w"
        )
        self.prompt = self.add_box(8)
        ttk.Label(
            self, text="Step 3: Paste the answer of the AI tool here"
        ).pack(anchor="w")
        self.answer = self.add_box(4)
        ttk.Button(self, text="Check Answer", command=self.check_answer).pack(
            anchor="w", pady=(0, 10)
        )

        ttk.Label(self, text="Step 4: Review the suggestion").pack(anchor="w")
        self.result = self.add_box(10)
        self.apply_button = ttk.Button(
            self, text="Apply Suggestion", command=self.apply, state="disabled"
        )
        self.apply_button.pack(anchor="w")

    def add_box(self, height):
        box = tk.Text(self, height=height, wrap="word", padx=6, pady=4)
        box.pack(fill="both", expand=True, pady=(4, 10))
        return box

    def set_text(self, box, text):
        box.delete("1.0", "end")
        box.insert("1.0", text)

    def refresh(self):
        # An old suggestion cannot be used after the timetable has changed
        self.suggestion = None
        self.apply_button.configure(state="disabled")

    def assistant(self):
        return AiAssistant(self.app.data, self.app.timetable)

    def make_prompt(self):
        try:
            prompt = self.assistant().make_prompt(self.request.get())
        except ValueError as error:
            messagebox.showerror("AI Assistant", str(error))
            return
        self.set_text(self.prompt, prompt)
        self.clipboard_clear()
        self.clipboard_append(prompt)

    def check_answer(self):
        """Show the changes and the conflicts. Nothing is changed here."""
        self.refresh()
        try:
            suggestion = self.assistant().read_answer(
                self.answer.get("1.0", "end")
            )
        except ValueError as error:
            self.set_text(self.result, str(error))
            return
        lines = ["Suggested changes:"] + suggestion.changes
        lines += ["Reason given by the AI tool: " + suggestion.reason, ""]
        if suggestion.problems:
            lines += ["Check by this program: NOT ACCEPTED"]
            lines += suggestion.problems
        else:
            lines += [
                "Check by this program: no conflicts. Click Apply "
                "Suggestion to accept it."
            ]
            self.suggestion = suggestion
            self.apply_button.configure(state="normal")
        self.set_text(self.result, "\n".join(lines))

    def apply(self):
        if self.suggestion:
            self.app.timetable = self.suggestion.timetable
            self.app.data_changed()
            self.set_text(
                self.result,
                "The suggestion was applied. See the Timetable page.",
            )
