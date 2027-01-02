// The page of the AI Timetable Assistant.
import { el, field, send, showMessage, store } from "./helpers.js";

export class AssistantView {
  constructor() {
    // The text stays here when the user goes to another page
    this.request = el("input", {
      placeholder: "Example: Move the SCD lecture on Wednesday to Thursday",
    });
    this.prompt = el("textarea", { rows: 9, readOnly: true });
    this.answer = el("textarea", { rows: 5 });
    this.result = el("div", { role: "status" });
  }

  draw() {
    this.result.replaceChildren(el("p", { className: "soft" },
      "The suggestion and its check will be shown here."));
    return [
      el("h2", {}, "AI Assistant"),
      el("div", { className: "two" },
        el("div", { className: "glass panel" },
          el("h3", {}, "1. Ask for a change"),
          field("Your request", this.request),
          el("div", {}, el("button", { className: "primary",
            onclick: () => this.makePrompt() }, "Make and Copy Prompt")),
          field("Paste this prompt in your AI tool", this.prompt)),
        el("div", { className: "glass panel" },
          el("h3", {}, "2. Check the answer"),
          field("Paste the answer of the AI tool", this.answer),
          el("div", {}, el("button", { className: "primary",
            onclick: () => this.checkAnswer() }, "Check Answer")),
          this.result)),
    ];
  }

  async makePrompt() {
    const result = await send("ai-prompt", { request: this.request.value });
    if (!result) return;
    this.prompt.value = result.prompt;
    try {
      await navigator.clipboard.writeText(result.prompt);
      showMessage("The prompt was copied.");
    } catch {
      this.prompt.select();
      showMessage("Copy the selected prompt.");
    }
  }

  // Show the suggestion. The timetable is not changed here.
  async checkAnswer() {
    this.result.replaceChildren();
    const result = await send("ai-check", { answer: this.answer.value });
    if (!result) return;
    const list = (items, className) => el("ul", { className },
      ...items.map((text) => el("li", {}, text)));
    const correct = result.problems.length === 0;
    this.result.replaceChildren(
      el("h3", {}, "3. Review the suggestion"), list(result.changes, ""),
      el("p", { className: "soft" }, "Reason: " + result.reason),
      el("p", { className: correct ? "good" : "bad" }, el("b", {}, correct
        ? "No conflicts. You can apply it."
        : "Not accepted, because it makes conflicts:")),
      list(result.problems, "problems"),
      el("button", { className: "primary", disabled: !correct,
        onclick: () => this.apply() }, "Apply Suggestion"));
  }

  async apply() {
    if (!await send("ai-apply")) return;
    showMessage("The suggestion was applied to the timetable.");
    this.answer.value = "";
    store.refresh();
  }
}
