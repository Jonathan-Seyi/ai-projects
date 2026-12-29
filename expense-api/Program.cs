using Microsoft.Data.Sqlite;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var dbPath = Path.GetFullPath(builder.Configuration["Expenses:Database"] ?? "App_Data/expenses.db",
    app.Environment.ContentRootPath);
var expenses = new ExpenseStore(dbPath);

app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (SqliteException ex) when (ex.SqliteErrorCode is 5 or 6 && !context.Response.HasStarted)
    {
        context.Response.Headers.RetryAfter = "1";
        await Results.Problem(statusCode: 503, title: "Expense store is busy. Try again.")
            .ExecuteAsync(context);
    }
});

app.MapGet("/expenses", (string? category) => expenses.List(category?.Trim().ToLowerInvariant()));

app.MapGet("/expenses/{id:guid}", IResult (Guid id) =>
    expenses.Find(id) is { } expense ? Results.Ok(expense) : Results.NotFound());

app.MapPost("/expenses", IResult (ExpenseInput input) =>
{
    var errors = Validate(input);
    if (errors.Count > 0) return Results.ValidationProblem(errors);
    var expense = MakeExpense(Guid.NewGuid(), input);
    expenses.Add(expense);
    return Results.Created($"/expenses/{expense.Id}", expense);
});

app.MapPut("/expenses/{id:guid}", IResult (Guid id, ExpenseInput input) =>
{
    var errors = Validate(input);
    if (errors.Count > 0) return Results.ValidationProblem(errors);
    var replacement = MakeExpense(id, input);
    return expenses.Replace(replacement) ? Results.Ok(replacement) : Results.NotFound();
});

app.MapDelete("/expenses/{id:guid}", IResult (Guid id) =>
    expenses.Remove(id) ? Results.NoContent() : Results.NotFound());

app.MapGet("/summary", IResult (DateOnly? from, DateOnly? to) =>
{
    if (from > to) return Results.BadRequest(new { error = "from must not be after to" });
    return Results.Ok(expenses.Summary(from ?? DateOnly.MinValue, to ?? DateOnly.MaxValue));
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
