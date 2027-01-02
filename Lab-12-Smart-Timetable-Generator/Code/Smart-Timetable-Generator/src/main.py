"""Smart University Timetable Generator. Run this file to start the program.

It opens the web pages of the "web" folder in the browser and gives the
requests of the pages to the controllers. It works only on this computer.
"""
import json
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import storage
from ai_assistant import AiAssistant
from conflict_checker import ConflictChecker
from controllers import DATA_FOLDER, DataController, TimetableController

WEB_FOLDER = Path(__file__).resolve().parent.parent / "web"
FILE_TYPES = {".html": "text/html", ".css": "text/css",
              ".js": "text/javascript"}
PORT = 8000


class App:
    """Keeps the controllers and answers the requests of the web pages."""

    def __init__(self):
        self.university = storage.load_file(DATA_FOLDER / "sample_data.json")
        checker = ConflictChecker(self.university)
        self.data = DataController(self.university)
        self.timetable = TimetableController(self.university, checker)
        self.assistant = AiAssistant(self.university, checker)
        self.saved = True

        # The address of each request and the function that does the work
        self.actions = {
            "/api/state": lambda body: {},
            "/api/save-item": self.save_item,
            "/api/remove-item": self.remove_item,
            "/api/slots": self.set_slots,
            "/api/generate": self.generate,
            "/api/edit": self.edit,
            "/api/free-slots": self.free_slots,
            "/api/save": self.save,
            "/api/open": self.open,
            "/api/export": self.export,
            "/api/ai-prompt": self.ai_prompt,
            "/api/ai-check": self.ai_check,
            "/api/ai-apply": self.ai_apply,
        }

    def state(self):
        """Everything that the web pages show."""
        return {**storage.university_to_dict(self.university),
                "conflicts": self.timetable.find_conflicts(),
                "files": self.timetable.file_names(), "saved": self.saved}

    def changed(self):
        self.saved = False
        self.assistant.suggestion = None  # it was made for the old timetable
        return {}

    def save_item(self, body):
        self.data.save_item(body["kind"], body["item"], body["is_new"])
        return self.changed()

    def remove_item(self, body):
        self.data.remove_item(body["kind"], body["key"])
        return self.changed()

    def set_slots(self, body):
        self.data.set_slots(body["days"], body["times"])
        return self.changed()

    def generate(self, _body):
        self.timetable.generate()
        return self.changed()

    def edit(self, body):
        problems = self.timetable.edit_entry(body["index"], body)
        if not problems:
            self.changed()
        return {"problems": problems}

    def free_slots(self, body):
        return {"free": self.timetable.free_slots(body["index"])}

    def save(self, body):
        self.timetable.save(body["name"])
        self.saved = True
        return {}

    def open(self, body):
        self.timetable.open(body["name"])
        self.changed()
        self.saved = True
        return {}

    def export(self, _body):
        return {"csv": self.timetable.export_csv()}

    def ai_prompt(self, body):
        return {"prompt": self.assistant.make_prompt(body["request"])}

    def ai_check(self, body):
        suggestion = self.assistant.read_answer(body["answer"])
        return {"changes": suggestion.changes, "reason": suggestion.reason,
                "problems": suggestion.problems}

    def ai_apply(self, _body):
        self.assistant.apply()
        return self.changed()


class RequestHandler(BaseHTTPRequestHandler):
    app: App
    lock = threading.Lock()  # only one request changes the data at a time

    def do_GET(self):  # pylint: disable=invalid-name
        """Send a file of the web folder."""
        name = self.path.split("?")[0].lstrip("/") or "index.html"
        path = (WEB_FOLDER / name).resolve()
        if WEB_FOLDER not in path.parents or not path.is_file():
            self.send_error(404)
            return
        self.reply(200, path.read_bytes(),
                   FILE_TYPES.get(path.suffix, "application/octet-stream"))

    def do_POST(self):  # pylint: disable=invalid-name
        """Do the work of a request and send the result with the new state."""
        # Other websites must not be able to use this program
        host = self.headers.get("Host", "")
        if (host.split(":")[0] not in ("127.0.0.1", "localhost")
                or self.headers.get("Origin", f"http://{host}")
                != f"http://{host}"
                or self.headers.get("Content-Type") != "application/json"):
            self.send_error(403)
            return
        action = self.app.actions.get(self.path)
        if action is None:
            self.send_error(404)
            return
        status = 200
        with self.lock:
            try:
                size = int(self.headers.get("Content-Length", 0))
                result = action(json.loads(self.rfile.read(size)))
            except (ValueError, OSError) as error:
                status, result = 400, {"error": str(error)}
            except (KeyError, TypeError, IndexError, AttributeError):
                status, result = 400, {"error": "The request is not correct."}
            result["state"] = self.app.state()
        self.reply(status, json.dumps(result).encode(), "application/json")

    def reply(self, status, content, file_type):
        self.send_response(status)
        self.send_header("Content-Type", f"{file_type}; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def log_message(self, format, *args):  # noqa: A002
        """Do not print every request."""


def make_server(port):
    RequestHandler.app = App()
    return ThreadingHTTPServer(("127.0.0.1", port), RequestHandler)


def main():
    try:
        server = make_server(PORT)
    except OSError:
        server = make_server(0)  # port 8000 is busy, so use a free port
    address = f"http://127.0.0.1:{server.server_port}"
    print(f"The program is running on {address}")
    print("Press Ctrl+C to stop it.")
    webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("The program has stopped.")


if __name__ == "__main__":
    main()
