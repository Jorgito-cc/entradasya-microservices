using System.Text.Json;
namespace EntradasYa.Orders.Domain;

public sealed class Order
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Email { get; set; } = "";
    public string UserName { get; set; } = "";
    public Guid EventId { get; set; }
    public Guid SectorId { get; set; }
    public int Quantity { get; set; }
    public string CardLast4 { get; set; } = "";
    public Guid IdempotencyKey { get; set; }
    public string RequestHash { get; set; } = "";
    public string Status { get; set; } = "pendiente";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public string EventTitle { get; set; } = "";
    public string EventDate { get; set; } = "";
    public string Venue { get; set; } = "";
    public string City { get; set; } = "";
    public string ImageUrl { get; set; } = "";
    public string SectorName { get; set; } = "";
    public decimal Total { get; set; }
    public bool Reserved { get; set; }
    public bool Released { get; set; }
    public string PaymentStatus { get; set; } = "";
    public bool TicketsIssued { get; set; }
    public bool NotificationSent { get; set; }
    public string? FailureReason { get; set; }
    public List<JsonElement> Tickets { get; set; } = [];
    public object View() => new
    {
        Id, UserId, EventId, EventTitle, EventDate, Venue, City, ImageUrl, SectorId, SectorName,
        Quantity, Total, Status, CreatedAt, NotificationSent, Tickets, FailureReason,
        DeliveryPending = Status == "pagada" && !TicketsIssued
    };
}
public sealed record PurchaseRequest(Guid EventId, Guid SectorId, int Quantity, string CardLast4);
public sealed record Buyer(Guid Id, string Email, string Name);
public sealed class BusinessException(int status, string code, string message) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}
