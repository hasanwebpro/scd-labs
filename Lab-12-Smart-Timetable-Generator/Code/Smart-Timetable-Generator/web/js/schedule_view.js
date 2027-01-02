// The page where an instructor or a student sees only their own classes.
import { cardText, drawWeek, el, getEntries, select, store }
  from "./helpers.js";

export class ScheduleView {
  constructor(role) {
    this.role = role; // "instructor" or "student"
    this.selected = "";
  }

  draw() {
    const { instructors, sections, conflicts } = store.state;
    const forInstructor = this.role === "instructor";
    const options = forInstructor
      ? instructors.map((item) => [item.instructor_id, item.name])
      : sections.map((item) => [item.name, item.name]);
    if (!options.some(([key]) => key === this.selected)) {
      this.selected = options[0]?.[0] || "";
    }
    const name = options.find(([key]) => key === this.selected)?.[1] || "";
    const list = select(options, this.selected, {
      "aria-label": forInstructor ? "Instructor" : "Section",
      onchange: () => { this.selected = list.value; store.refresh(); } });
    const entries = getEntries().filter((entry) => this.selected
      === (forInstructor ? entry.instructor_id : entry.section));
    // A timetable with conflicts is not shown to other people
    const ready = entries.length > 0 && conflicts.length === 0;
    return [
      el("div", { className: "bar" },
        el("h2", {}, `${forInstructor ? "Teaching" : "Class"} Schedule: ${name}`),
        el("span", { className: "space" }), list,
        el("button", { disabled: !ready, onclick: () => window.print() },
          "Export PDF")),
      ready ? drawWeek(entries, (entry) => el("div",
        { className: "class " + entry.color }, ...cardText(entry)))
        : el("div", { className: "glass panel" }, "The timetable is not ready."),
    ];
  }
}
