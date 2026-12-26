"""Physical Ball Race: starts the game in your browser.

    python main.py                  play
    python main.py --editor         open the level editor
    python main.py my_level.json    play one level file (old or new format)

Standard library only. The server listens on this computer only, and saves
levels, playlists and wins as plain JSON files in this folder.
"""
import argparse
import json
import mimetypes
import re
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
LEVELS = WEB / "levels"
WINS = ROOT / "wins.json"
PLAYLISTS = LEVELS / "playlists.json"
FILE_RE = re.compile(r"(classic/)?[a-z0-9][a-z0-9-]{0,60}\.json")
MAX_BODY = 5_000_000

# Windows can have these mapped wrongly in the registry, which breaks modules.
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("font/woff2", ".woff2")

write_lock = threading.Lock()


def read_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def write_text(path, text):
    """Write through a temp file so a crash never leaves half a level behind."""
    tmp = path.with_suffix(".tmp")
    tmp.write_text(text, encoding="utf-8", newline="\n")
    tmp.replace(path)


class Handler(SimpleHTTPRequestHandler):
    opened = None  # level passed on the command line
    allowed_hosts = set()

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def log_message(self, fmt, *args):
        if args and str(args[1] if len(args) > 1 else "").startswith(("4", "5")):
            super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def reply(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def host_ok(self):
        # Refuse requests made through another site's name (DNS rebinding).
        return self.headers.get("Host", "") in self.allowed_hosts

    def do_GET(self):
        if not self.host_ok():
            return self.reply(403, {"error": "Unknown host."})
        if urlparse(self.path).path != "/api/state":
            return super().do_GET()
        levels = {}
        for p in [*LEVELS.glob("*.json"), *(LEVELS / "classic").glob("*.json")]:
            if p != PLAYLISTS and (data := read_json(p, None)) is not None:
                levels[p.relative_to(LEVELS).as_posix()] = data
        self.reply(200, {"levels": levels, "playlists": read_json(PLAYLISTS, {}),
                         "wins": read_json(WINS, {}), "opened": self.opened})

    def body(self):
        size = int(self.headers.get("Content-Length") or 0)
        if not 0 < size <= MAX_BODY:
            raise ValueError("Nothing to save, or the file is too large.")
        text = self.rfile.read(size).decode("utf-8")
        return text, json.loads(text)

    def level_path(self):
        name = parse_qs(urlparse(self.path).query).get("file", [""])[0]
        if not FILE_RE.fullmatch(name) or name == "playlists.json":
            raise ValueError("That is not a valid level file name.")
        return LEVELS / name

    def write_request(self, action):
        # Browsers always send Origin on cross-site writes; only accept our own.
        origin = self.headers.get("Origin")
        if not self.host_ok() or (origin and urlparse(origin).netloc not in self.allowed_hosts):
            return self.reply(403, {"error": "Not allowed from another site."})
        try:
            with write_lock:
                action(urlparse(self.path).path)
        except (ValueError, UnicodeDecodeError) as err:
            return self.reply(400, {"error": str(err)})
        except OSError as err:
            return self.reply(500, {"error": f"Could not write the file: {err.strerror}"})
        self.reply(200, {"ok": True})

    def do_PUT(self):
        def action(route):
            text, data = self.body()
            if not isinstance(data, dict):
                raise ValueError("Expected a JSON object.")
            if route == "/api/level":
                write_text(self.level_path(), text)
            elif route == "/api/playlists":
                write_text(PLAYLISTS, json.dumps(data, indent=2) + "\n")
            elif route == "/api/wins":
                write_text(WINS, json.dumps(data, indent=2) + "\n")
            else:
                raise ValueError("Unknown address.")
        self.write_request(action)

    def do_DELETE(self):
        def action(route):
            if route != "/api/level":
                raise ValueError("Unknown address.")
            path = self.level_path()
            if path.exists():
                # Deleted levels go to a trash folder, so they can be rescued.
                trash = LEVELS / ".trash"
                trash.mkdir(exist_ok=True)
                path.replace(trash / path.name)
        self.write_request(action)


class Server(ThreadingHTTPServer):
    # On Windows, address reuse lets two servers share one port, so a second
    # copy of the game would never move on to the next free port.
    allow_reuse_address = sys.platform != "win32"


def main():
    ap = argparse.ArgumentParser(description="Physical Ball Race")
    ap.add_argument("level", nargs="?", help="play a single level file")
    ap.add_argument("--editor", action="store_true", help="open the level editor")
    ap.add_argument("--port", type=int, default=8123)
    ap.add_argument("--no-browser", action="store_true", help="do not open a browser window")
    args = ap.parse_args()

    if args.level:
        Handler.opened = read_json(Path(args.level), None)
        if Handler.opened is None:
            sys.exit(f"Could not read a level from {args.level}")

    server = None
    for port in range(args.port, args.port + 10):
        try:
            server = Server(("127.0.0.1", port), Handler)
            break
        except OSError:
            continue
    if server is None:
        sys.exit(f"Ports {args.port} to {args.port + 9} are all in use. Try --port 9000.")

    Handler.allowed_hosts = {f"localhost:{port}", f"127.0.0.1:{port}"}
    url = f"http://localhost:{port}/" + ("#editor" if args.editor else "")
    print(f"Physical Ball Race is running at {url}\nPress Ctrl+C to stop.")
    if not args.no_browser:
        threading.Timer(0.3, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBye!")


if __name__ == "__main__":
    main()
