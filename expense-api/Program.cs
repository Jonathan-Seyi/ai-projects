using System.Collections.Concurrent;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var expenses = new ConcurrentDictionary<Guid, Expense>();

app.MapGet("/expenses", (string? category) =>
    expenses.Values.Where(e => category == null ||
        string.Equals(e.Category, category.Trim(), StringComparison.OrdinalIgnoreCase))
        .OrderBy(e => e.Date).ThenBy(e => e.Id).ToArray());

app.MapGet("/expenses/{id:guid}", IResult (Guid id) =>
    expenses.TryGetValue(id, out var expense) ? Results.Ok(expense) : Results.NotFound());

app.MapPost("/expenses", IResult (ExpenseInput input) =>
{
    var errors = Validate(input);
    if (errors.Count > 0) return Results.ValidationProblem(errors);
    var expense = MakeExpense(Guid.NewGuid(), input);
    expenses[expense.Id] = expense;
    return Results.Created($"/expenses/{expense.Id}", expense);
});

app.MapPut("/expenses/{id:guid}", IResult (Guid id, ExpenseInput input) =>
{
    var errors = Validate(input);
    if (errors.Count > 0) return Results.ValidationProblem(errors);
    var replacement = MakeExpense(id, input);
    while (expenses.TryGetValue(id, out var previous))
        if (expenses.TryUpdate(id, replacement, previous)) return Results.Ok(replacement);
    return Results.NotFound();
});

app.MapDelete("/expenses/{id:guid}", IResult (Guid id) =>
    expenses.TryRemove(id, out _) ? Results.NoContent() : Results.NotFound());

app.MapGet("/summary", IResult (DateOnly? from, DateOnly? to) =>
{
    if (from > to) return Results.BadRequest(new { error = "from must not be after to" });
    var selected = expenses.Values.Where(e =>
        (!from.HasValue || e.Date >= from.Value) &&
        (!to.HasValue || e.Date <= to.Value)).ToArray();
    var categories = selected.GroupBy(e => e.Category, StringComparer.OrdinalIgnoreCase)
        .Select(g => new { category = g.Key.ToLowerInvariant(), total = g.Sum(e => e.Amount) })
        .OrderBy(g => g.category).ToArray();
    return Results.Ok(new { count = selected.Length, total = selected.Sum(e => e.Amount), categories });
});

app.Run();

static Expense MakeExpense(Guid id, ExpenseInput input) =>
    new(id, input.Description!.Trim(), input.Category!.Trim().ToLowerInvariant(),
        input.Amount, input.Date);

static Dictionary<string, string[]> Validate(ExpenseInput input)
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(input.Description) || input.Description.Trim().Length > 120)
        errors["description"] = ["Enter a description of 1–120 characters."];
    if (string.IsNullOrWhiteSpace(input.Category) || input.Category.Trim().Length > 40)
        errors["category"] = ["Enter a category of 1–40 characters."];
    if (input.Amount <= 0 || input.Amount > 1000000 || decimal.Round(input.Amount, 2) != input.Amount)
        errors["amount"] = ["Enter a positive amount up to 1000000 with at most two decimal places."];
    if (input.Date == default) errors["date"] = ["Enter a valid date."];
    return errors;
}

record ExpenseInput(string? Description, string? Category, decimal Amount, DateOnly Date);
record Expense(Guid Id, string Description, string Category, decimal Amount, DateOnly Date);
