using System.Text.Json;
using EntradasYa.Orders.Application;
using EntradasYa.Orders.Domain;
using Npgsql;
using NpgsqlTypes;
namespace EntradasYa.Orders.Infrastructure;

public sealed record PostgresSettings(string ConnectionString);
public sealed class PostgresOrderRepository(NpgsqlDataSource dataSource, PostgresSettings settings) : IOrderRepository
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public async Task Initialize(CancellationToken ct)
    {
        await using var command = dataSource.CreateCommand("""
            CREATE TABLE IF NOT EXISTS orders (
              id uuid PRIMARY KEY, user_id uuid NOT NULL, event_id uuid NOT NULL,
              idempotency_key uuid NOT NULL, status text NOT NULL CHECK(status IN ('pendiente','pagada','rechazada','cancelada')),
              data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,idempotency_key)
            );
            CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders(user_id,created_at DESC);
            CREATE INDEX IF NOT EXISTS orders_event_status_idx ON orders(event_id,status);
            """);
        await command.ExecuteNonQueryAsync(ct);
    }
    public async Task<bool> Healthy(CancellationToken ct)
    {
        await using var command = dataSource.CreateCommand("SELECT 1");
        return (int)(await command.ExecuteScalarAsync(ct))! == 1;
    }
    public async Task<Order> InsertOrGet(Order order, CancellationToken ct)
    {
        await using var insert = dataSource.CreateCommand("""
            INSERT INTO orders(id,user_id,event_id,idempotency_key,status,data,created_at)
            VALUES(@id,@user,@event,@key,@status,@data,@created) ON CONFLICT(user_id,idempotency_key) DO NOTHING
            """);
        insert.Parameters.AddWithValue("id", order.Id);
        insert.Parameters.AddWithValue("user", order.UserId);
        insert.Parameters.AddWithValue("event", order.EventId);
        insert.Parameters.AddWithValue("key", order.IdempotencyKey);
        insert.Parameters.AddWithValue("status", order.Status);
        insert.Parameters.AddWithValue("data", NpgsqlDbType.Jsonb, JsonSerializer.Serialize(order, Json));
        insert.Parameters.AddWithValue("created", order.CreatedAt);
        await insert.ExecuteNonQueryAsync(ct);
        await using var query = dataSource.CreateCommand("SELECT data::text FROM orders WHERE user_id=@user AND idempotency_key=@key");
        query.Parameters.AddWithValue("user", order.UserId);
        query.Parameters.AddWithValue("key", order.IdempotencyKey);
        return JsonSerializer.Deserialize<Order>((string)(await query.ExecuteScalarAsync(ct))!, Json)!;
    }
    public async Task<Order?> Get(Guid id, CancellationToken ct)
    {
        await using var query = dataSource.CreateCommand("SELECT data::text FROM orders WHERE id=@id");
        query.Parameters.AddWithValue("id", id);
        var value = await query.ExecuteScalarAsync(ct);
        return value is string json ? JsonSerializer.Deserialize<Order>(json, Json) : null;
    }
    public Task<List<Order>> ForUser(Guid id, CancellationToken ct) => ReadMany("user_id", id, ct);
    public Task<List<Order>> ForEvent(Guid id, CancellationToken ct) => ReadMany("event_id", id, ct);
    private async Task<List<Order>> ReadMany(string column, Guid id, CancellationToken ct)
    {
        await using var command = dataSource.CreateCommand($"SELECT data::text FROM orders WHERE {column}=@id ORDER BY created_at DESC");
        command.Parameters.AddWithValue("id", id);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var orders = new List<Order>();
        while (await reader.ReadAsync(ct)) orders.Add(JsonSerializer.Deserialize<Order>(reader.GetString(0), Json)!);
        return orders;
    }
    public async Task Save(Order order, CancellationToken ct)
    {
        await using var command = dataSource.CreateCommand("UPDATE orders SET status=@status,data=@data WHERE id=@id");
        command.Parameters.AddWithValue("id", order.Id);
        command.Parameters.AddWithValue("status", order.Status);
        command.Parameters.AddWithValue("data", NpgsqlDbType.Jsonb, JsonSerializer.Serialize(order, Json));
        await command.ExecuteNonQueryAsync(ct);
    }
    public async Task<IAsyncDisposable?> TryLease(Guid id, CancellationToken ct)
    {
        // Lease connections never occupy the query pool while waiting on HTTP.
        // Otherwise concurrent workflows could exhaust that pool and starve their own Save calls.
        var lockSettings = new NpgsqlConnectionStringBuilder(settings.ConnectionString) { Pooling = false };
        var connection = new NpgsqlConnection(lockSettings.ConnectionString);
        await connection.OpenAsync(ct);
        try
        {
            await using var command = new NpgsqlCommand("SELECT pg_try_advisory_lock(hashtextextended(@key,0))", connection);
            command.Parameters.AddWithValue("key", id.ToString());
            if ((bool)(await command.ExecuteScalarAsync(ct))!) return new SessionLease(connection, id);
            await connection.DisposeAsync(); return null;
        }
        catch { await connection.DisposeAsync(); throw; }
    }
    private sealed class SessionLease(NpgsqlConnection connection, Guid id) : IAsyncDisposable
    {
        public async ValueTask DisposeAsync()
        {
            try
            {
                await using var unlock = new NpgsqlCommand("SELECT pg_advisory_unlock(hashtextextended(@key,0))", connection);
                unlock.Parameters.AddWithValue("key", id.ToString());
                await unlock.ExecuteNonQueryAsync();
            }
            finally { await connection.DisposeAsync(); }
        }
    }
}
