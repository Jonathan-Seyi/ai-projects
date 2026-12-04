# Expense API

A dependency-free ASP.NET Core minimal API for tracking expenses and reporting category totals. Uses decimal arithmetic and a thread-safe in-memory store. All amounts are assumed to be in one currency.

## Run locally

Install the .NET 10 SDK, then from this directory run:

```sh
dotnet run --no-launch-profile --urls http://127.0.0.1:5080
```

Create an expense:

```sh
curl -i -X POST http://127.0.0.1:5080/expenses -H 'Content-Type: application/json' -d '{"description":"Lunch","category":"Food","amount":12.50,"date":"2026-12-04"}'
```

| Method | Path | Purpose |
|---|---|---|
| GET | /expenses?category=food | List, optionally filter by category |
| POST | /expenses | Create |
| GET | /expenses/{id} | Retrieve |
| PUT | /expenses/{id} | Replace all editable fields |
| DELETE | /expenses/{id} | Remove |
| GET | /summary?from=2026-12-01&to=2026-12-31 | Inclusive date range totals |

Invalid inputs return HTTP 400; unknown IDs return 404. Dates use ISO YYYY-MM-DD. Omit either summary bound for an open-ended range.

## Integration checks

With the API running on port 5080 and an empty store, run `python3 smoke_test.py` in another terminal. The script uses only Python's standard library.

## Limitations

Data disappears on restart. This is a local demonstration, without authentication, durable storage, currency conversion, or pagination. Do not expose it publicly. SQLite persistence and database-backed integration tests are future improvements.
