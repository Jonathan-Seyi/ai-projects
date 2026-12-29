# Software engineering portfolio

Projects in backend development, routing algorithms, data analysis and applied AI by [Jonathan Oluwaseyi](https://github.com/Jonathan-Seyi).

## Two projects to try first

### [Wayline · Offline transit planner](./wayline)

[![Wayline checks](https://github.com/Jonathan-Seyi/ai-projects/actions/workflows/wayline.yml/badge.svg?branch=main)](https://github.com/Jonathan-Seyi/ai-projects/actions/workflows/wayline.yml)

Should you change trains to save eight minutes? Compare trip times, adjust the minimum connection time and suspend lines on a fictional transit network. A JavaScript router searches by number of boardings. An independent simulation checks the results against each scheduled train.

[<img src="./wayline/docs/desktop.png" alt="Wayline showing two trip options, a transfer timeline and an interactive transit diagram" width="680">](./wayline)

**Try it** — [Download the ZIP](https://github.com/Jonathan-Seyi/ai-projects/archive/refs/heads/main.zip), extract it and open `wayline/index.html`. No installation or API key is needed.

[Search algorithm](./wayline/router.js) · [2,312 comparison cases](./wayline/test/router.test.js) · [Mobile preview](./wayline/docs/mobile.png)

### [Expense API · C# and SQLite](./expense-api)

[![Expense API checks](https://github.com/Jonathan-Seyi/ai-projects/actions/workflows/expense-api.yml/badge.svg?branch=main)](https://github.com/Jonathan-Seyi/ai-projects/actions/workflows/expense-api.yml)

An ASP.NET Core API records expenses and reports category totals over an inclusive date range. The database stores integer cents. HTTP tests restart the server between writes and check that simultaneous inserts, edits and deletions behave correctly.

**Try it** — [Create a sample expense](./expense-api#try-it), restart the server and request the monthly summary.

[HTTP endpoints](./expense-api/Program.cs) · [SQLite queries](./expense-api/ExpenseStore.cs) · [Integration tests](./expense-api/smoke_test.py)

## More projects

| Project | Engineering focus | Stack |
|---|---|---|
| [Task API](./task-api) | Compare live CRUD responses to an OpenAPI contract. Filter and paginate records with optional file persistence. | Node.js, OpenAPI |
| [Log Insights](./log-insights) | Validate JSON Lines access logs and calculate status counts, common routes and p95 latency. | Python |
| [Application Atlas](./job-application-tracker) | Track applications in the browser, filter the pipeline and export a CSV. | JavaScript, localStorage |
| [AI Resume Match](./ai-resume-match) | Compare job requirements against a résumé using local phrase matching and optional model feedback. | Python, Streamlit |
| [AI Notes Chat](./ai-rag-notes-chat) | Retrieve and rank passages from notes, then display the evidence behind an optional generated answer. | Python, Streamlit |
| [AI Support Ticket Assistant](./ai-support-ticket-assistant) | Extract reproduction steps, triage an issue and draft a support response. | Python, Streamlit |

Each project has its own setup instructions. Use sample data when trying the demos. Keep API keys in your local environment.
