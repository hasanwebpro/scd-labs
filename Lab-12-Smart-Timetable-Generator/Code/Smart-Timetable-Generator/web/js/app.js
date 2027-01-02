// Starts the web pages and changes the page when the menu is clicked.
import { AssistantView } from "./assistant_view.js";
import { DataView } from "./data_view.js";
import { clearMessage, el, send, store } from "./helpers.js";
import { ScheduleView } from "./schedule_view.js";
import { TimetableView } from "./timetable_view.js";

// The pages of each role
const PAGES = {
  coordinator: {
    Timetable: new TimetableView(),
    Courses: new DataView("courses"),
    Instructors: new DataView("instructors"),
    Rooms: new DataView("rooms"),
    Sections: new DataView("sections"),
    "Time Slots": new DataView("slots"),
    "AI Assistant": new AssistantView(),
  },
  instructor: { "My Schedule": new ScheduleView("instructor") },
  student: { "My Schedule": new ScheduleView("student") },
};

const role = document.getElementById("role");
let current = "Timetable";

function show() {
  const pages = PAGES[role.value];
  if (!(current in pages)) [current] = Object.keys(pages);
  document.getElementById("menu").replaceChildren(
    ...Object.keys(pages).map((name) => {
      const button = el("button",
        { onclick: () => { current = name; clearMessage(); show(); } }, name);
      if (name === current) button.setAttribute("aria-current", "page");
      return button;
    }));
  document.getElementById("page").replaceChildren(...pages[current].draw());
}

// Warn the user before changes are lost
window.addEventListener("beforeunload", (event) => {
  if (store.state && !store.state.saved) event.preventDefault();
});

store.refresh = show;
role.value = "coordinator";
role.addEventListener("change", show);
if (await send("state")) show();
