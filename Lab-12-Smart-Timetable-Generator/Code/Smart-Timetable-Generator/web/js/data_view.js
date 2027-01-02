// The pages for courses, instructors, rooms, sections and time slots.
import { el, field, openDialog, select, send, showMessage, store }
  from "./helpers.js";

// The columns of each list
const LISTS = {
  courses: { title: "Courses", one: "Course", key: "code", columns: {
    Code: (c) => c.code, Title: (c) => c.title,
    "Classes in a week": (c) => c.sessions,
    Instructor: (c) => instructorName(c.instructor_id),
    Section: (c) => c.section, Type: (c) => (c.needs_lab ? "Lab" : "Lecture") } },
  instructors: { title: "Instructors", one: "Instructor", key: "instructor_id",
    columns: { ID: (i) => i.instructor_id, Name: (i) => i.name,
      Courses: (i) => i.courses.join(", "),
      "Free slots": (i) => Object.values(i.available).flat().length } },
  rooms: { title: "Rooms", one: "Room", key: "room_no", columns: {
    Room: (r) => r.room_no, Type: (r) => r.room_type, Seats: (r) => r.capacity } },
  sections: { title: "Sections", one: "Section", key: "name", columns: {
    Section: (s) => s.name, Students: (s) => s.size } },
};

function instructorName(id) {
  const person = store.state.instructors.find((i) => i.instructor_id === id);
  return person ? person.name : id;
}

export class DataView {
  constructor(kind) {
    this.kind = kind;
  }

  draw() {
    if (this.kind === "slots") return this.drawSlots();
    const list = LISTS[this.kind];
    const items = store.state[this.kind];
    const rows = items.map((item) => el("tr", {},
      ...Object.values(list.columns).map((get) => el("td", {}, String(get(item)))),
      el("td", {},
        el("button", { onclick: () => this.edit(item) }, "Edit"),
        el("button", { className: "danger",
          onclick: () => this.remove(item[list.key]) }, "Remove"))));
    return [
      el("div", { className: "bar" }, el("h2", {}, list.title),
        el("span", { className: "space" }),
        el("button", { className: "primary", onclick: () => this.edit(null) },
          "Add " + list.one)),
      el("div", { className: "glass list" }, el("table", {},
        el("thead", {}, el("tr", {},
          ...Object.keys(list.columns).map((text) => el("th", {}, text)),
          el("th"))),
        el("tbody", {}, ...rows))),
    ];
  }

  // Open the form. item is null for a new item.
  edit(item) {
    const list = LISTS[this.kind];
    const form = this[this.kind + "Form"](item || {});
    openDialog(`${item ? "Edit" : "Add"} ${list.one}`, form.content, "Save",
      async () => {
        const result = await send("save-item",
          { kind: this.kind, item: form.read(), is_new: item === null });
        if (result) showMessage("Saved.");
        return result !== null;
      });
  }

  async remove(key) {
    if (!window.confirm(`Remove ${key}?`)) return;
    if (await send("remove-item", { kind: this.kind, key })) {
      showMessage(`${key} was removed.`);
    }
    store.refresh();
  }

  // Each form has its content and a read() function that returns the item.
  // The code of an old item cannot be changed.

  coursesForm(item) {
    const { instructors, sections } = store.state;
    const code = el("input", { value: item.code || "", required: true,
      readOnly: Boolean(item.code) });
    const title = el("input", { value: item.title || "", required: true });
    const sessions = el("input", { type: "number", min: 1, required: true,
      value: item.sessions || 2 });
    const teacher = select(instructors.map((i) => [i.instructor_id, i.name]),
      item.instructor_id || instructors[0]?.instructor_id);
    const section = select(sections.map((s) => [s.name, s.name]),
      item.section || sections[0]?.name);
    const type = select([["", "Lecture"], ["lab", "Lab"]],
      item.needs_lab ? "lab" : "");
    return {
      content: [el("div", { className: "fields" }, field("Code", code),
        field("Classes in a week", sessions), field("Title", title, "wide"),
        field("Instructor", teacher), field("Section", section),
        field("Type", type))],
      read: () => ({ code: code.value, title: title.value,
        sessions: sessions.value, instructor_id: teacher.value,
        section: section.value, needs_lab: type.value === "lab" }),
    };
  }

  instructorsForm(item) {
    const { days, times } = store.state;
    const id = el("input", { value: item.instructor_id || "", required: true,
      readOnly: Boolean(item.instructor_id) });
    const name = el("input", { value: item.name || "", required: true });
    const courses = el("input", { value: (item.courses || []).join(", "),
      placeholder: "SCD, OS" });
    // One check box for every day and time. A new instructor is always free.
    const boxes = [];
    const rows = days.map((day) => el("tr", {}, el("th", {}, day),
      ...times.map((time) => {
        const free = !item.available
          || (item.available[day] || []).includes(time);
        const box = el("input", { type: "checkbox", checked: free,
          "aria-label": `${day} ${time}` });
        boxes.push({ day, time, box });
        return el("td", {}, box);
      })));
    return {
      content: [el("div", { className: "fields" }, field("ID", id),
        field("Name", name), field("Courses", courses, "wide")),
      el("div", {}, el("p", { className: "soft" }, "Free time slots"),
        el("table", { className: "checks" }, el("tr", {}, el("th"),
          ...times.map((time) => el("th", {}, time))), ...rows))],
      read: () => {
        const available = {};
        for (const { day, time, box } of boxes) {
          if (box.checked) (available[day] ||= []).push(time);
        }
        return { instructor_id: id.value, name: name.value, available,
          courses: splitList(courses.value, ",") };
      },
    };
  }

  roomsForm(item) {
    const room = el("input", { value: item.room_no || "", required: true,
      readOnly: Boolean(item.room_no) });
    const capacity = el("input", { type: "number", min: 1, required: true,
      value: item.capacity || 40 });
    const type = select([["Lecture Room", "Lecture Room"],
      ["Laboratory", "Laboratory"]], item.room_type || "Lecture Room");
    return {
      content: [el("div", { className: "fields" }, field("Room", room),
        field("Seats", capacity), field("Type", type))],
      read: () => ({ room_no: room.value, capacity: capacity.value,
        room_type: type.value }),
    };
  }

  sectionsForm(item) {
    const name = el("input", { value: item.name || "", required: true,
      readOnly: Boolean(item.name) });
    const size = el("input", { type: "number", min: 1, required: true,
      value: item.size || 40 });
    return {
      content: [el("div", { className: "fields" }, field("Section", name),
        field("Students", size))],
      read: () => ({ name: name.value, size: size.value }),
    };
  }

  drawSlots() {
    const days = el("textarea", { rows: 7, value: store.state.days.join("\n") });
    const times = el("textarea", { rows: 7, value: store.state.times.join("\n") });
    const save = async () => {
      const result = await send("slots", { days: splitList(days.value, "\n"),
        times: splitList(times.value, "\n") });
      if (!result) return;
      showMessage("The time slots were saved.");
      store.refresh();
    };
    return [
      el("div", { className: "bar" }, el("h2", {}, "Time Slots"),
        el("span", { className: "space" }),
        el("button", { className: "primary", onclick: save }, "Save")),
      el("div", { className: "two" },
        el("div", { className: "glass panel" },
          field("Working days, one in each line", days)),
        el("div", { className: "glass panel" },
          field("Times of a day, like 09:00-10:00", times))),
    ];
  }
}

function splitList(text, separator) {
  return text.split(separator).map((part) => part.trim()).filter(Boolean);
}
