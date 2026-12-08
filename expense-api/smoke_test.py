import json
import urllib.request
import urllib.error

BASE = "http://127.0.0.1:5080"

def request(method, path, data=None):
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(BASE + path, data=body, method=method,
                                 headers={"Content-Type": "application/json"})
    try:
        response = urllib.request.urlopen(req, timeout=5)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        raw = response.read()
        return response.status, json.loads(raw) if raw else None

def main():
    item = {"description": "Lunch", "category": "Food", "amount": 12.5,
            "date": "2026-12-04"}
    assert request("GET", "/expenses") == (200, []), "Start with an empty store"
    assert request("POST", "/expenses", dict(item, amount=-1))[0] == 400
    status, created = request("POST", "/expenses", item)
    assert status == 201
    path = "/expenses/" + created["id"]
    try:
        assert request("GET", path)[1]["category"] == "food"
        assert request("GET", "/expenses?category=FOOD")[1] == [created]
        assert request("GET", "/summary?from=2026-12-01&to=2026-12-31")[1]["total"] == 12.5
        assert request("GET", "/summary?from=2026-12-05")[1]["count"] == 0
        assert request("GET", "/summary?from=2026-12-05&to=2026-12-01")[0] == 400
        assert request("PUT", path, dict(item, amount=20))[0] == 200
        assert request("GET", "/summary")[1]["total"] == 20
    finally:
        assert request("DELETE", path)[0] == 204
    assert request("GET", path)[0] == 404
    print("Expense API smoke checks passed")

if __name__ == "__main__":
    main()
