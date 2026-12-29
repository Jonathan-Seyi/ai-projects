using System.Globalization;
using Microsoft.Data.Sqlite;

sealed class ExpenseStore
{
    private readonly string connectionString;

    public ExpenseStore(string path)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = path,
            DefaultTimeout = 5
        }.ToString();

        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = """
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS expenses (
                id TEXT PRIMARY KEY,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                amount_cents INTEGER NOT NULL CHECK (amount_cents BETWEEN 1 AND 100000000),
                spent_on TEXT NOT NULL
            ) STRICT;
            CREATE INDEX IF NOT EXISTS ix_expenses_date ON expenses(spent_on, id);
            CREATE INDEX IF NOT EXISTS ix_expenses_category ON expenses(category, spent_on, id);
            """;
        command.ExecuteNonQuery();
    }

    public List<Expense> List(string? category)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = "SELECT id, description, category, amount_cents, spent_on FROM expenses";
        if (category != null)
        {
            command.CommandText += " WHERE category = $category";
            command.Parameters.AddWithValue("$category", category);
        }
        command.CommandText += " ORDER BY spent_on, id";
        using var reader = command.ExecuteReader();
        var rows = new List<Expense>();
        while (reader.Read()) rows.Add(ReadExpense(reader));
        return rows;
    }

    public Expense? Find(Guid id)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT id, description, category, amount_cents, spent_on
            FROM expenses WHERE id = $id
            """;
        command.Parameters.AddWithValue("$id", id.ToString());
        using var reader = command.ExecuteReader();
        return reader.Read() ? ReadExpense(reader) : null;
    }

    public void Add(Expense expense) => Write(expense, """
        INSERT INTO expenses (id, description, category, amount_cents, spent_on)
        VALUES ($id, $description, $category, $cents, $date)
        """);

    public bool Replace(Expense expense) => Write(expense, """
        UPDATE expenses SET description = $description, category = $category,
            amount_cents = $cents, spent_on = $date
        WHERE id = $id
        """);

    public bool Remove(Guid id)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = "DELETE FROM expenses WHERE id = $id";
        command.Parameters.AddWithValue("$id", id.ToString());
        return command.ExecuteNonQuery() == 1;
    }

    public ExpenseSummary Summary(DateOnly from, DateOnly to)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT category, COUNT(*), SUM(amount_cents)
            FROM expenses
            WHERE spent_on BETWEEN $from AND $to
            GROUP BY category ORDER BY category
            """;
        command.Parameters.AddWithValue("$from", FormatDate(from));
        command.Parameters.AddWithValue("$to", FormatDate(to));
        using var reader = command.ExecuteReader();
        var categories = new List<CategoryTotal>();
        long count = 0;
        while (reader.Read())
        {
            count += reader.GetInt64(1);
            categories.Add(new CategoryTotal(reader.GetString(0), reader.GetInt64(2) / 100m));
        }
        return new ExpenseSummary(count, categories.Sum(c => c.Total), categories);
    }

    private SqliteConnection Open()
    {
        var db = new SqliteConnection(connectionString);
        try
        {
            db.Open();
            return db;
        }
        catch
        {
            db.Dispose();
            throw;
        }
    }

    private bool Write(Expense expense, string sql)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = sql;
        command.Parameters.AddWithValue("$id", expense.Id.ToString());
        command.Parameters.AddWithValue("$description", expense.Description);
        command.Parameters.AddWithValue("$category", expense.Category);
        command.Parameters.AddWithValue("$cents", decimal.ToInt64(expense.Amount * 100m));
        command.Parameters.AddWithValue("$date", FormatDate(expense.Date));
        return command.ExecuteNonQuery() == 1;
    }

    private static string FormatDate(DateOnly date) => date.ToString("O", CultureInfo.InvariantCulture);

    private static Expense ReadExpense(SqliteDataReader reader) =>
        new(Guid.Parse(reader.GetString(0)), reader.GetString(1), reader.GetString(2),
            reader.GetInt64(3) / 100m,
            DateOnly.ParseExact(reader.GetString(4), "O", CultureInfo.InvariantCulture));
}

record CategoryTotal(string Category, decimal Total);
record ExpenseSummary(long Count, decimal Total, List<CategoryTotal> Categories);
