"""Test safe_fetch against a local test server and the real joke API."""
import json
import os
import pprint
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

os.environ["NO_PROXY"] = "127.0.0.1,localhost"
from safe_fetch import safe_fetch  # noqa: E402

JOKE = {"type": "programming", "id": 101,
        "setup": "Why do programmers keep a backup copy of their code?",
        "punchline": "Because even good code can crash."}
FLAKY_HITS = {"count": 0}


class TestServer(BaseHTTPRequestHandler):
    """Local server that behaves well or badly depending on the path."""

    def do_GET(self):  # pylint: disable=invalid-name
        if self.path == "/joke":
            self.reply(200, json.dumps(JOKE))
        elif self.path == "/flaky":
            FLAKY_HITS["count"] += 1
            if FLAKY_HITS["count"] < 3:
                self.reply(503, "busy")
            else:
                self.reply(200, json.dumps(JOKE))
        elif self.path == "/bad-json":
            self.reply(200, "<html>this is not json</html>")
        elif self.path == "/server-error":
            self.reply(500, "internal error")
        elif self.path == "/slow":
            time.sleep(2.5)
            self.reply(200, json.dumps(JOKE))

    def reply(self, code, body):
        data = body.encode()
        self.send_response(code)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except BrokenPipeError:
            pass  # the client already gave up (timeout test)

    def log_message(self, *args):
        pass


server = HTTPServer(("127.0.0.1", 8765), TestServer)
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:8765"

TESTS = [
    ("Test 1: working server (success)", f"{BASE}/joke", {}),
    ("Test 2: server fails twice, then works (retry)", f"{BASE}/flaky", {}),
    ("Test 3: HTTP status error (500)", f"{BASE}/server-error", {}),
    ("Test 4: invalid JSON in the reply", f"{BASE}/bad-json", {}),
    ("Test 5: timeout (server takes 2.5 s, limit 1 s)", f"{BASE}/slow",
     {"timeout": 1}),
    ("Test 6: connection error (nothing is listening)",
     "http://127.0.0.1:9/joke", {}),
]
for title, url, options in TESTS:
    print(f"\n{title}\nURL: {url}")
    result = safe_fetch(url, **options)
    print("Result:", pprint.pformat(result, width=70, sort_dicts=False))
server.shutdown()
