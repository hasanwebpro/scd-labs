// Small functions that all pages use.

// The latest data from the program. It is updated after every request.
export const store = { state: null, refresh: null };

// Make one HTML element. Text is added as plain text, so it is always safe.
export function el(tag, settings = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(settings)) {
    if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
    else if (name in element) element[name] = value;
    else element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

let timer;
export function showMessage(text, isError = false) {
  // If a form is open, the error is shown inside the form
  const formError = document.querySelector("dialog[open] .error-text");
  if (formError) formError.textContent = isError ? text : "";
  if (formError && isError) return;
  const box = document.getElementById("message");
  box.textContent = text;
  box.className = isError ? "error" : "";
  clearTimeout(timer);
  timer = setTimeout(() => { box.textContent = ""; }, isError ? 8000 : 3500);
}

// Send a request to the program. It returns null if there was an error.
export async function send(address, body = {}) {
  let result;
  try {
    const answer = await fetch("/api/" + address, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    result = await answer.json();
  } catch {
    showMessage("The program is not running. Start it again.", true);
    return null;
  }
  store.state = result.state;
  if (result.error) {
    showMessage(result.error, true);
    return null;
  }
  return result;
}

// Make a drop-down list. An option is [value, text].
export function select(options, value, settings = {}) {
  const list = el("select", settings,
    ...options.map(([key, text]) => el("option", { value: key }, text)));
  list.value = value;
  return list;
}

export function clearMessage() {
  document.getElementById("message").textContent = "";
}

export function field(text, input, className = "") {
  return el("label", { className }, text, input);
}

// Open the window with a form. The window closes if save() returns true.
export function openDialog(title, content, buttonText, save) {
  const dialog = document.getElementById("dialog");
  const form = el("form", {
    async onsubmit(event) {
      event.preventDefault();
      if (await save()) {
        dialog.close();
        store.refresh();
      }
    },
  },
  el("h3", { id: "dialog-title" }, title), ...content,
  el("p", { className: "error-text", role: "alert" }),
  el("div", { className: "bar" }, el("span", { className: "space" }),
    el("button", { type: "button", onclick: () => dialog.close() }, "Cancel"),
    el("button", { className: "primary" }, buttonText)));
  dialog.setAttribute("aria-labelledby", "dialog-title");
  dialog.replaceChildren(form);
  dialog.showModal();
}

// Draw the weekly timetable. makeCard() makes the card of one class.
export function drawWeek(entries, makeCard) {
  const { days, times } = store.state;
  const rows = times.map((time) => el("tr", {}, el("th", {}, time),
    ...days.map((day) => {
      const cell = el("td", {}, ...entries
        .filter((entry) => entry.day === day && entry.time === time)
        .map(makeCard));
      cell.dataset.day = day;
      cell.dataset.time = time;
      return cell;
    })));
  return el("div", { className: "glass week" }, el("table", {},
    el("thead", {}, el("tr", {}, el("th", {}, "Time"),
      ...days.map((day) => el("th", {}, day)))),
    el("tbody", {}, ...rows)));
}

// The timetable entries with their course, instructor name and color.
export function getEntries() {
  const { timetable, courses, instructors, sections } = store.state;
  return timetable.map((entry, index) => {
    const course = courses.find((item) => item.code === entry.course_code);
    const person = instructors.find(
      (item) => item.instructor_id === entry.instructor_id);
    const section = course ? course.section : "";
    const place = sections.findIndex((item) => item.name === section);
    return { ...entry, index, course, section,
      instructor: person ? person.name : entry.instructor_id,
      color: "color" + Math.max(place, 0) % 5 };
  });
}

export function cardText(entry) {
  return [el("b", {}, entry.course_code), entry.instructor, el("br"),
    entry.room_no + " | " + entry.section];
}
