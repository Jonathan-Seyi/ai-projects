import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from analyzer import summarize

ROOT = Path(__file__).resolve().parents[1]


def row(path="/health", duration=1, status=200):
    return json.dumps({"path": path, "duration_ms": duration,
                       "status": status, "method": "get"})


class RegressionTests(unittest.TestCase):
    def test_top_paths_limit_and_query_grouping(self):
        rows = [row(f"/p{i:02}") for i in range(12)]
        rows += [row("/p11?x=1"), row("/p11?x=2")]
        report = summarize(iter(rows))
        self.assertEqual(report["requests"], 14)
        self.assertEqual(len(report["top_paths"]), 10)
        self.assertEqual(report["top_paths"][0], {"path": "/p11", "count": 3})
        self.assertEqual(report["top_paths"][-1]["path"], "/p08")
        self.assertEqual(report["methods"], {"GET": 14})

    def test_physical_line_numbers_and_numeric_validation(self):
        report = summarize(["\n", row(duration=True), row(status=600),
                            row(duration=float("nan")), row(status=100),
                            row(status=599)])
        self.assertEqual(report["invalid_lines"], [2, 3, 4])
        self.assertEqual(report["status_classes"], {"1xx": 1, "5xx": 1})

    def test_cli_strict_and_missing_file(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "input.jsonl"
            path.write_text(row() + "\ninvalid\n", encoding="utf-8")
            command = [sys.executable, str(ROOT / "analyzer.py")]
            for flags, expected in [([], 0), (["--strict"], 1)]:
                result = subprocess.run(command + [str(path)] + flags,
                                        capture_output=True, text=True, timeout=10)
                self.assertEqual(result.returncode, expected, result.stderr)
                self.assertEqual(json.loads(result.stdout)["invalid_lines"], [2])
            result = subprocess.run(command + [str(path.with_suffix(".missing"))],
                                    capture_output=True, text=True, timeout=10)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
