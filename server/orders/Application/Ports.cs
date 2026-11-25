using System.Text.Json;
using EntradasYa.Orders.Domain;
namespace EntradasYa.Orders.Application;

public interface IOrderRepository
{
    Task Initialize(CancellationToken ct);
    Task<bool> Healthy(CancellationToken ct);
    Task<Order> InsertOrGet(Order order, CancellationToken ct);
    Task<Order?> Get(Guid id, CancellationToken ct);
    Task<List<Order>> ForUser(Guid userId, CancellationToken ct);
    Task<List<Order>> ForEvent(Guid eventId, CancellationToken ct);
    Task Save(Order order, CancellationToken ct);
    Task<IAsyncDisposable?> TryLease(Guid id, CancellationToken ct);
}
public sealed class EventSnapshot
{
    public Guid Id { get; set; }
    public Guid OrganizerId { get; set; }
    public string Title { get; set; } = "";
    public string Date { get; set; } = "";
    public string Venue { get; set; } = "";
    public string City { get; set; } = "";
    public string ImageUrl { get; set; } = "";
}
public sealed class SectorSnapshot
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
}
public sealed class Reservation
{
    public EventSnapshot Event { get; set; } = new();
    public SectorSnapshot Sector { get; set; } = new();
    public decimal Total { get; set; }
}
public interface ICommerceGateway
{
    Task<Reservation> Reserve(Order order, CancellationToken ct);
    Task Release(Guid orderId, CancellationToken ct);
    Task<string> Pay(Order order, CancellationToken ct);
    Task<List<JsonElement>> Issue(Order order, CancellationToken ct);
    Task Notify(Order order, CancellationToken ct);
    Task<EventSnapshot> GetEvent(Guid id, CancellationToken ct);
}
