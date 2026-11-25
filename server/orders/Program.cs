using System.Security.Claims;
using System.Text;
using EntradasYa.Orders.Application;
using EntradasYa.Orders.Domain;
using EntradasYa.Orders.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

EnvironmentFile.Load(Path.Combine(Directory.GetCurrentDirectory(), ".env"));
var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options => options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ");
string Required(string key) => builder.Configuration[key] ?? throw new InvalidOperationException($"Falta variable {key}.");
var database = new Uri(Required("DATABASE_URL"));
var credentials = database.UserInfo.Split(':', 2);
var connection = new NpgsqlConnectionStringBuilder
{
    Host = database.Host, Port = database.Port > 0 ? database.Port : 5432,
    Database = database.AbsolutePath.Trim('/'), Username = Uri.UnescapeDataString(credentials[0]),
    Password = Uri.UnescapeDataString(credentials[1]), MaxPoolSize = 20, Timeout = 5, CommandTimeout = 10
};
builder.Services.AddSingleton(NpgsqlDataSource.Create(connection.ConnectionString));
builder.Services.AddSingleton(new PostgresSettings(connection.ConnectionString));
builder.Services.AddSingleton<IOrderRepository, PostgresOrderRepository>();
builder.Services.AddScoped<OrderService>();
builder.Services.AddHttpClient<ICommerceGateway, HttpCommerceGateway>(client => client.Timeout = TimeSpan.FromSeconds(int.Parse(Required("HTTP_TIMEOUT_SECONDS"))));
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Required("JWT_SECRET"))),
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256], ValidateIssuer = true, ValidIssuer = Required("JWT_ISSUER"),
        ValidateAudience = true, ValidAudience = Required("JWT_AUDIENCE"), ValidateLifetime = true,
        ClockSkew = TimeSpan.FromSeconds(15), RoleClaimType = "role", NameClaimType = "name"
    };
    options.Events = new JwtBearerEvents
    {
        OnChallenge = async context =>
        {
            context.HandleResponse(); context.Response.StatusCode = 401;
            await context.Response.WriteAsJsonAsync(new { message = "Iniciá sesión para continuar.", code = "unauthorized" });
        },
        OnForbidden = async context =>
        {
            context.Response.StatusCode = 403;
            await context.Response.WriteAsJsonAsync(new { message = "Tu cuenta no tiene permiso para esta acción.", code = "forbidden" });
        }
    };
});
builder.Services.AddAuthorizationBuilder().AddPolicy("cliente", policy => policy.RequireRole("cliente"))
    .AddPolicy("organizador", policy => policy.RequireRole("organizador"));
var app = builder.Build();
app.Use(async (context, next) =>
{
    try { await next(context); }
    catch (BusinessException error)
    { context.Response.StatusCode = error.Status; await context.Response.WriteAsJsonAsync(new { message = error.Message, code = error.Code }); }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { }
    catch (Exception error)
    {
        app.Logger.LogError(error, "No se pudo atender {Method} {Path}", context.Request.Method, context.Request.Path);
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new { message = "Ocurrió un error. Tu compra sigue guardada; podés reintentar.", code = "internal_error" });
    }
});
app.UseAuthentication(); app.UseAuthorization();
Buyer BuyerFrom(ClaimsPrincipal user) => new(Guid.Parse(user.FindFirstValue("sub")!), user.FindFirstValue("email") ?? "", user.FindFirstValue("name") ?? "Cliente");
app.MapGet("/health", async (IOrderRepository repository, CancellationToken ct) =>
{
    try { return await repository.Healthy(ct) ? Results.Ok(new { status = "ok", service = "orders", database = "ok" }) : Results.StatusCode(503); }
    catch { return Results.Json(new { status = "unavailable", service = "orders", database = "unavailable" }, statusCode: 503); }
});
app.MapPost("/api/orders", async (PurchaseRequest request, HttpContext context, OrderService service) =>
{
    if (!Guid.TryParse(context.Request.Headers["Idempotency-Key"].FirstOrDefault(), out var key))
        throw new BusinessException(400, "invalid_idempotency_key", "La compra necesita una clave válida para evitar duplicados.");
    using var workflow = new CancellationTokenSource(TimeSpan.FromSeconds(50));
    var order = await service.Purchase(BuyerFrom(context.User), key, request, workflow.Token);
    return Results.Created($"/api/orders/{order.Id}", order.View());
}).RequireAuthorization("cliente");
app.MapGet("/api/orders", async (ClaimsPrincipal user, OrderService service, CancellationToken ct) =>
    Results.Ok(new { items = (await service.List(BuyerFrom(user).Id, ct)).Select(order => order.View()) })).RequireAuthorization("cliente");
app.MapGet("/api/orders/sales", async (Guid eventId, ClaimsPrincipal user, OrderService service, CancellationToken ct) =>
    Results.Ok(await service.Sales(eventId, BuyerFrom(user).Id, ct))).RequireAuthorization("organizador");
app.MapGet("/api/orders/{id:guid}", async (Guid id, ClaimsPrincipal user, OrderService service, CancellationToken ct) =>
    Results.Ok((await service.Owned(id, BuyerFrom(user).Id, ct)).View())).RequireAuthorization("cliente");
app.MapPost("/api/orders/{id:guid}/retry", async (Guid id, ClaimsPrincipal user, OrderService service) =>
{
    using var workflow = new CancellationTokenSource(TimeSpan.FromSeconds(50));
    return Results.Ok((await service.Resume(id, BuyerFrom(user).Id, workflow.Token)).View());
}).RequireAuthorization("cliente");
await app.Services.GetRequiredService<IOrderRepository>().Initialize(CancellationToken.None);
app.Run($"http://{Required("HOST")}:{Required("PORT")}");
