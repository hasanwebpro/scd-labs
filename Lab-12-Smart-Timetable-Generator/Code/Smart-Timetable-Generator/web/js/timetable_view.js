// The page where the coordinator generates, views and edits the timetable.
import { cardText, drawWeek, el, field, getEntries, openDialog, select, send,
  showMessage, store } from "./helpers.js";

export class TimetableView {
  constructor() {
    this.section = ""; // empty means all sections
  }

  draw() {
    const { conflicts, timetable, courses, sections, saved } = store.state;
    const ready = timetable.length > 0;
    const correct = ready && conflicts.length === 0;
    const filter = select(
      [["", "All sections"], ...sections.map((s) => [s.name, s.name])],
      this.section, { "aria-label": "Show section",
        onchange: () => { this.section = filter.value; store.refresh(); } });

    let status = ["Not generated", ""];
    if (ready) status = correct ? ["Valid", "good"] : ["Not valid", "bad"];
    const number = (text, value, color = "") => el("div", { className: "glass" },
      el("span", { className: "soft" }, text),
      el("b", { className: color }, String(value)));

    const page = [
      el("div", { className: "bar" }, el("h2", {}, "Weekly Timetable"
        + (this.section ? `: ${this.section}` : "")),
        el("span", { className: "space" }), filter,
        el("button", { onclick: () => this.open() }, "Open"),
        el("button", { disabled: !correct, onclick: () => this.save() },
          saved ? "Save" : "Save *"),
        el("button", { disabled: !correct, onclick: () => this.exportCsv() },
          "Export CSV"),
        el("button", { disabled: !correct, onclick: () => window.print() },
          "Export PDF"),
        el("button", { className: "primary", onclick: () => this.generate() },
          "Generate")),
      el("div", { className: "numbers" }, number("Status", ...status),
        number("Classes", timetable.length), number("Courses", courses.length),
        number("Conflicts", conflicts.length, conflicts.length ? "bad" : "")),
    ];
    if (conflicts.length) {
      page.push(el("div", { className: "glass conflicts" },
        el("h3", {}, "Conflicts"),
        el("ul", {}, ...conflicts.map((text) => el("li", {}, text)))));
    }
    const entries = getEntries().filter(
      (entry) => !this.section || entry.section === this.section);
    this.week = drawWeek(entries, (entry) => this.makeCard(entry));
    page.push(this.week);
    page.push(el("p", { className: "soft" }, ready
      ? "Drag a class to a green place, or click it to edit."
      : "Click Generate to make the timetable."));
    return page;
  }

  makeCard(entry) {
    return el("button", {
      className: "class " + entry.color,
      draggable: true,
      onclick: () => this.edit(entry),
      ondragstart: (event) => this.startMove(event, entry),
      ondragend: () => store.refresh(),
    }, ...cardText(entry));
  }

  // Show the places where the class fits while it is dragged
  async startMove(event, entry) {
    event.dataTransfer.setData("text/plain", entry.course_code);
    const result = await send("free-slots", { index: entry.index });
    if (!result) return;
    this.week.classList.add("moving");
    for (const cell of this.week.querySelectorAll("td")) {
      const { day, time } = cell.dataset;
      if (!result.free.some((s) => s.day === day && s.time === time)) continue;
      cell.classList.add("fits");
      cell.ondragover = (e) => { e.preventDefault(); cell.classList.add("over"); };
      cell.ondragleave = () => cell.classList.remove("over");
      cell.ondrop = async (e) => {
        e.preventDefault();
        await this.saveEdit({ ...entry, day, time });
        store.refresh();
      };
    }
  }

  // Returns the problems. An empty list means that the edit is saved.
  async saveEdit({ index, day, time, room_no, instructor_id }) {
    const result = await send("edit",
      { index, day, time, room_no, instructor_id });
    if (!result) return [];
    if (!result.problems.length) showMessage("The class was changed.");
    return result.problems;
  }

  edit(entry) {
    const { days, times, rooms, instructors } = store.state;
    const same = (list) => list.map((text) => [text, text]);
    // Only instructors who can teach this course are shown
    const teachers = instructors.filter(
      (item) => item.courses.includes(entry.course_code));
    const day = select(same(days), entry.day);
    const time = select(same(times), entry.time);
    const room = select(rooms.map((item) => [item.room_no,
      `${item.room_no}, ${item.capacity} seats`]),
    entry.room_no);
    const teacher = select(
      teachers.map((item) => [item.instructor_id, item.name]),
      entry.instructor_id);
    const problems = el("ul", { className: "problems", role: "alert" });
    const title = entry.course ? entry.course.title : "";
    openDialog(`Edit ${entry.course_code}`, [
      el("p", { className: "soft" }, `${title} | ${entry.section}`),
      el("div", { className: "fields" }, field("Day", day), field("Time", time),
        field("Room", room), field("Instructor", teacher)),
      problems,
    ], "Save Change", async () => {
      const found = await this.saveEdit({ index: entry.index, day: day.value,
        time: time.value, room_no: room.value, instructor_id: teacher.value });
      problems.replaceChildren(...found.map((text) => el("li", {}, text)));
      return found.length === 0;
    });
  }

  async generate() {
    if (store.state.timetable.length
        && !window.confirm("Replace the present timetable with a new one?")) {
      return;
    }
    if (await send("generate")) showMessage("The timetable is ready.");
    store.refresh();
  }

  save() {
    const name = el("input", { value: "my_timetable", required: true });
    openDialog("Save Timetable", [field("File name", name)], "Save",
      async () => {
        const result = await send("save", { name: name.value.trim() });
        if (result) showMessage("The timetable was saved in the data folder.");
        return result !== null;
      });
  }

  open() {
    const files = select(store.state.files.map((name) => [name, name]),
      store.state.files[0]);
    const note = store.state.saved ? []
      : [el("p", { className: "bad" }, "Changes that are not saved will be lost.")];
    openDialog("Open Timetable", [field("File", files), ...note], "Open",
      async () => (await send("open", { name: files.value })) !== null);
  }

  async exportCsv() {
    const result = await send("export");
    if (!result) return;
    // \uFEFF tells Excel that the text is UTF-8
    const file = new Blob(["\uFEFF" + result.csv], { type: "text/csv" });
    const link = el("a", { href: URL.createObjectURL(file),
      download: "timetable.csv" });
    link.click();
    URL.revokeObjectURL(link.href);
  }
}
