# Expense API

Track expenses and answer questions such as “How much went to food last week?” This .NET 10 minimal API keeps data in SQLite between runs. It accepts decimal amounts in one currency and returns category totals for any inclusive date range.

## Try it

Run the following commands from `expense-api` with the .NET 10 SDK installed. The first build restores Microsoft.Data.Sqlite from NuGet.

```sh
dotnet run --no-launch-profile --urls http://127.0.0.1:5080
```

In a second terminal, create a sample expense.

```sh
curl -i -X POST http://127.0.0.1:5080/expenses -H 'Content-Type: application/json' -d '{"description":"Lunch","category":"Food","amount":12.50,"date":"2026-12-04"}'
```

Stop and restart the server with the same command, then query December.

```sh
curl 'http://127.0.0.1:5080/summary?from=2026-12-01&to=2026-12-31'
```

With only the sample row in the database, the response is equivalent to

```json
{"count":1,"total":12.50,"categories":[{"category":"food","total":12.50}]}
```

## HTTP contract

| Method | Path | Result |
|---|---|---|
| GET | `/expenses?category=food` | All rows ordered by date and ID, optionally filtered by category |
| POST | `/expenses` | 201 with a new expense and Location header |
| GET | `/expenses/{id}` | One expense by UUID |
| PUT | `/expenses/{id}` | Full replacement, retaining the original ID |
| DELETE | `/expenses/{id}` | 204 on removal |
| GET | `/summary?from=2026-12-01&to=2026-12-31` | Count, overall total and totals by category. Either date can be omitted. |

Descriptions accept 1–120 characters and categories accept 1–40 after trimming. Categories are lowercased on writes and lookups. Amounts must be positive, at most 1,000,000 and have at most two decimal places. Dates use YYYY-MM-DD. Invalid input returns 400, missing records return 404 and a busy database returns 503 after a five-second lock timeout.

## Storage decisions

- The service creates `App_Data/expenses.db` under the content root. Set `Expenses__Database` to a different file path before starting the process to isolate a second dataset. Keep the database and its journal files out of source control.
- The API converts decimal amounts to integer cents before writing. SQLite sums integers, so adding 0.10 and 0.20 yields exactly 0.30. ISO calendar dates sort in chronological order.
- One parameterized statement performs each mutation. An update checks the row count and cannot recreate an already deleted expense. The summary reads all groups in one query so counts and totals describe the same snapshot.
- Date and category indexes serve the list filters. Write-ahead logging permits overlapping reads and a write, though SQLite still serializes writers. Two valid edits to the same row use last-write-wins semantics.

## Integration checks

Run a debug build first.

```sh
dotnet build
```

Then run the standard-library Python 3.10+ tests.

```sh
python3 smoke_test.py
```

The suite starts the compiled API on temporary loopback ports and uses a fresh on-disk database per test. It checks restarts after each mutation, invalid writes, Unicode category lookup, exact totals, date boundaries and concurrent inserts. It leaves the regular database untouched.

This is a single-user local demo with no authentication, pagination or currency conversion. Keep it on loopback and use sample data.
