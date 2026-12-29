"""Exercise the built API over HTTP against disposable on-disk databases."""

import json
import os
import re
import sqlite3
import subprocess
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from pathlib import Path

APP = Path(__file__).resolve().parent / "bin/Debug/net10.0/ExpenseApi.dll"
LUNCH = {"description": " Lunch ", "category": " Food ", "amount": 12.50, "date": "2026-12-04"}


@contextmanager
def server(database):
    env = dict(os.environ, Expenses__Database=str(database), ASPNETCORE_ENVIRONMENT="Production")
    log_path = database.parent.parent / "server.log"
    with log_path.open("wb") as log:
        process = subprocess.Popen(
            ["dotnet", str(APP), "--urls", "http://127.0.0.1:0"],
            stdout=log, stderr=subprocess.STDOUT, env=env
        )
        try:
            deadline = time.monotonic() + 25
            while time.monotonic() < deadline:
                output = log_path.read_text(errors="replace")
                match = re.search(r"Now listening on: (http://127\.0\.0\.1:\d+)", output)
                if match:
                    yield match.group(1)
                    return
                if process.poll() is not None:
                    break
                time.sleep(0.1)
            raise RuntimeError(f"API did not start. Run dotnet build first.\n{output}")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


def request(base, method, path, data=None):
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(base + path, data=body, method=method,
                                 headers={"Content-Type": "application/json"})
    try:
        response = urllib.request.urlopen(req, timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        raw = response.read()
        return response.status, json.loads(raw) if raw else None


class ExpenseTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / "store" / "test.db"

    def test_create_update_and_delete_survive_restarts(self):
        with server(self.db) as base:
            self.assertEqual(request(base, "GET", "/expenses"), (200, []))
            status, created = request(base, "POST", "/expenses", LUNCH)
            self.assertEqual(status, 201)
            self.assertEqual((created["category"], created["description"]), ("food", "Lunch"))
            path = "/expenses/" + created["id"]

        with server(self.db) as base:
            self.assertEqual(request(base, "GET", path), (200, created))
            self.assertEqual(request(base, "GET", "/expenses?category=FOOD"), (200, [created]))
            status, updated = request(base, "PUT", path, dict(LUNCH, amount=20.01))
            self.assertEqual(status, 200)
            self.assertEqual(updated, dict(created, amount=20.01))

        with server(self.db) as base:
            self.assertEqual(request(base, "GET", path), (200, updated))
            self.assertEqual(request(base, "DELETE", path), (204, None))

        with server(self.db) as base:
            self.assertEqual(request(base, "GET", path)[0], 404)
            self.assertEqual(request(base, "PUT", path, LUNCH)[0], 404)
            self.assertEqual(request(base, "DELETE", path)[0], 404)
            self.assertEqual(request(base, "GET", "/summary"),
                             (200, {"count": 0, "total": 0, "categories": []}))

    def test_exact_cents_inclusive_dates_and_order(self):
        with server(self.db) as base:
            for day, category, amount in [(5, "Travel", 3), (4, "Food", 0.1),
                                          (4, "FOOD", 0.2), (3, "Other", 1)]:
                item = dict(LUNCH, amount=amount, date=f"2026-12-{day:02d}", category=category)
                self.assertEqual(request(base, "POST", "/expenses", item)[0], 201)
            rows = request(base, "GET", "/expenses")[1]
            self.assertEqual(rows, sorted(rows, key=lambda e: (e["date"], e["id"])))
            self.assertEqual(request(base, "GET", "/summary?from=2026-12-04&to=2026-12-05"),
                             (200, {"count": 3, "total": 3.3, "categories": [
                                 {"category": "food", "total": 0.3},
                                 {"category": "travel", "total": 3}]}))
            self.assertEqual(request(base, "GET", "/summary?to=2026-12-03")[1]["total"], 1)
            self.assertEqual(request(base, "GET", "/summary?from=2026-12-06")[1]["count"], 0)
            self.assertEqual(request(base, "GET", "/summary?from=2026-12-05&to=2026-12-04")[0], 400)
        with closing(sqlite3.connect(self.db)) as db:
            cents = db.execute("SELECT SUM(amount_cents) FROM expenses").fetchone()[0]
        self.assertEqual(cents, 430)

    def test_invalid_writes_leave_saved_data_unchanged(self):
        with server(self.db) as base:
            item = dict(LUNCH, description="O'Brien", category="Café")
            created = request(base, "POST", "/expenses", item)[1]
            for invalid in ({"amount": -1}, {"amount": 0.001}, {"amount": 1000000.01},
                            {"category": " "}, {"description": "a" * 121}):
                data = dict(item, **invalid)
                self.assertEqual(request(base, "POST", "/expenses", data)[0], 400)
                self.assertEqual(request(base, "PUT", "/expenses/" + created["id"], data)[0], 400)
            self.assertEqual(request(base, "GET", "/expenses?category=CAF%C3%89"), (200, [created]))
            self.assertEqual(request(base, "GET", "/expenses?category=%27%20OR%201=1--"), (200, []))
            self.assertEqual(request(base, "GET", "/expenses"), (200, [created]))

    def test_simultaneous_writers(self):
        with server(self.db) as base, ThreadPoolExecutor(max_workers=6) as pool:
            def create(index):
                item = dict(LUNCH, amount=0.01, description=f"Item {index}")
                status, row = request(base, "POST", "/expenses", item)
                self.assertEqual(status, 201)
                return row["id"]

            self.assertEqual(len(set(pool.map(create, range(24)))), 24)
            self.assertEqual(request(base, "GET", "/summary")[1]["total"], 0.24)


if __name__ == "__main__":
    unittest.main(verbosity=2)
