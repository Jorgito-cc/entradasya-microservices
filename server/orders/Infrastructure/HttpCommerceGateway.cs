using System.Net.Http.Json;
using System.Text.Json;
using EntradasYa.Orders.Application;
using EntradasYa.Orders.Domain;
namespace EntradasYa.Orders.Infrastructure;

public sealed class HttpCommerceGateway(HttpClient http, IConfiguration config) : ICommerceGateway
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private string Required(string key) => config[key] ?? throw new InvalidOperationException($"Falta {key}.");
    private async Task<T> Call<T>(string service, string path, object? body, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(body is null ? HttpMethod.Get : HttpMethod.Post, Required(service + "_URL").TrimEnd('/') + path);
        request.Headers.Add("X-Service-Key", Required("SERVICE_KEY"));
        if (body is not null) request.Content = JsonContent.Create(body, options: Json);
        HttpResponseMessage response;
        try { response = await http.SendAsync(request, ct); }
        catch (Exception error) when (error is HttpRequestException or TaskCanceledException)
        { throw new BusinessException(503, "service_unavailable", "Un servicio está temporalmente ocupado. Tu compra quedó guardada; podés reintentarla."); }
        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                var message = "No se pudo completar este paso de la compra. Intentá nuevamente.";
                try
                {
                    using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
                    foreach (var key in new[] { "message", "detail" })
                        if (document.RootElement.TryGetProperty(key, out var item) && item.ValueKind == JsonValueKind.String) message = item.GetString()!;
                }
                catch (JsonException) { }
                var status = (int)response.StatusCode;
                throw new BusinessException(status is 400 or 404 or 409 or 422 ? status : 502, "upstream_error", message);
            }
            return (await response.Content.ReadFromJsonAsync<T>(Json, ct)) ?? throw new BusinessException(502, "invalid_response", "Un servicio devolvió una respuesta incompleta.");
        }
    }
    public Task<Reservation> Reserve(Order order, CancellationToken ct) => Call<Reservation>("EVENTS", "/internal/reservations", new { OrderId = order.Id, order.EventId, order.SectorId, order.Quantity }, ct);
    public async Task Release(Guid orderId, CancellationToken ct) => _ = await Call<JsonElement>("EVENTS", $"/internal/reservations/{orderId}/release", new { }, ct);
    public async Task<string> Pay(Order order, CancellationToken ct)
    {
        var payment = await Call<JsonElement>("PAYMENTS", "/internal/payments", new { OrderId = order.Id, Amount = order.Total, order.CardLast4 }, ct);
        return payment.GetProperty("status").GetString() ?? "";
    }
    public async Task<List<JsonElement>> Issue(Order order, CancellationToken ct)
    {
        var tickets = await Call<JsonElement>("TICKETS", "/internal/tickets", new
        { OrderId = order.Id, order.UserId, order.EventId, order.EventTitle, order.EventDate, order.Venue, order.City, order.SectorName, order.Quantity }, ct);
        return tickets.GetProperty("items").EnumerateArray().Select(ticket => ticket.Clone()).ToList();
    }
    public async Task Notify(Order order, CancellationToken ct) => _ = await Call<JsonElement>("NOTIFICATIONS", "/internal/notifications/confirmation", new
    { OrderId = order.Id, order.Email, Name = order.UserName, order.EventTitle, order.Quantity, order.Total, TicketsUrl = Required("WEB_URL").TrimEnd('/') + $"/compras/{order.Id}" }, ct);
    public Task<EventSnapshot> GetEvent(Guid id, CancellationToken ct) => Call<EventSnapshot>("EVENTS", $"/internal/events/{id}", null, ct);
}
