using System.Security.Cryptography;
using System.Text;
using EntradasYa.Orders.Domain;
namespace EntradasYa.Orders.Application;

public sealed class OrderService(IOrderRepository repository, ICommerceGateway gateway, ILogger<OrderService> logger)
{
    public async Task<Order> Purchase(Buyer buyer, Guid key, PurchaseRequest request, CancellationToken ct)
    {
        if (request.EventId == Guid.Empty || request.SectorId == Guid.Empty || key == Guid.Empty)
            throw new BusinessException(400, "invalid_request", "El evento, sector y la clave de compra son obligatorios.");
        if (request.Quantity is < 1 or > 6)
            throw new BusinessException(400, "invalid_quantity", "Podés comprar entre 1 y 6 entradas por compra.");
        if (request.CardLast4 is null || request.CardLast4.Length != 4 || !request.CardLast4.All(char.IsAsciiDigit))
            throw new BusinessException(400, "invalid_payment", "Ingresá los últimos cuatro dígitos de la tarjeta simulada.");
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(
            $"{request.EventId:D}|{request.SectorId:D}|{request.Quantity}|{request.CardLast4}")));
        var order = await repository.InsertOrGet(new Order
        {
            Id = Guid.NewGuid(), UserId = buyer.Id, Email = buyer.Email, UserName = buyer.Name,
            EventId = request.EventId, SectorId = request.SectorId, Quantity = request.Quantity,
            CardLast4 = request.CardLast4, IdempotencyKey = key, RequestHash = hash
        }, ct);
        if (order.RequestHash != hash)
            throw new BusinessException(409, "idempotency_conflict", "Esta clave de compra ya se usó con otros datos.");
        return await Resume(order.Id, buyer.Id, ct);
    }

    public async Task<Order> Resume(Guid id, Guid userId, CancellationToken ct)
    {
        var order = await Owned(id, userId, ct);
        await using var lease = await repository.TryLease(id, ct);
        if (lease is null) return order;
        order = await Owned(id, userId, ct);
        if (order.Status is "rechazada" or "cancelada") return order;
        if (!order.Reserved)
        {
            Reservation reservation;
            try { reservation = await gateway.Reserve(order, ct); }
            catch (BusinessException error) when (error.Status is 404 or 409 or 422)
            {
                order.Status = "rechazada";
                order.FailureReason = error.Message;
                await repository.Save(order, ct);
                throw;
            }
            order.EventTitle = reservation.Event.Title;
            order.EventDate = reservation.Event.Date;
            order.Venue = reservation.Event.Venue;
            order.City = reservation.Event.City;
            order.ImageUrl = reservation.Event.ImageUrl;
            order.SectorName = reservation.Sector.Name;
            order.Total = reservation.Total;
            order.Reserved = true;
            await repository.Save(order, ct);
        }
        if (string.IsNullOrEmpty(order.PaymentStatus))
        {
            order.PaymentStatus = await gateway.Pay(order, ct);
            if (order.PaymentStatus == "aprobado") order.Status = "pagada";
            await repository.Save(order, ct);
        }
        if (order.PaymentStatus == "rechazado")
        {
            if (!order.Released) { await gateway.Release(order.Id, ct); order.Released = true; }
            order.Status = "rechazada";
            order.FailureReason = "El pago simulado fue rechazado. Los cupos se liberaron.";
            await repository.Save(order, ct);
            return order;
        }
        if (order.PaymentStatus != "aprobado")
            throw new BusinessException(502, "payment_unknown", "No se pudo confirmar el pago. Reintentá esta misma compra.");
        if (!order.TicketsIssued)
        {
            try
            {
                order.Tickets = await gateway.Issue(order, ct);
                if (order.Tickets.Count != order.Quantity)
                    throw new BusinessException(502, "tickets_incomplete", "La emisión todavía no está completa.");
                order.TicketsIssued = true;
                await repository.Save(order, ct);
            }
            catch (Exception error) when (error is not OperationCanceledException || !ct.IsCancellationRequested)
            {
                logger.LogWarning("Emisión pendiente para orden {OrderId}: {ErrorType}", order.Id, error.GetType().Name);
                return order;
            }
        }
        if (!order.NotificationSent)
        {
            try
            {
                await gateway.Notify(order, ct);
                order.NotificationSent = true;
                await repository.Save(order, ct);
            }
            catch (Exception error) when (error is not OperationCanceledException || !ct.IsCancellationRequested)
            { logger.LogWarning("Correo pendiente para orden pagada {OrderId}: {ErrorType}", order.Id, error.GetType().Name); }
        }
        return order;
    }
    public async Task<Order> Owned(Guid id, Guid userId, CancellationToken ct)
    {
        var order = await repository.Get(id, ct);
        if (order is null || order.UserId != userId)
            throw new BusinessException(404, "not_found", "No encontramos esta compra.");
        return order;
    }
    public Task<List<Order>> List(Guid userId, CancellationToken ct) => repository.ForUser(userId, ct);
    public async Task<object> Sales(Guid eventId, Guid organizerId, CancellationToken ct)
    {
        var ev = await gateway.GetEvent(eventId, ct);
        if (ev.OrganizerId != organizerId)
            throw new BusinessException(403, "forbidden", "Solo podés ver las ventas de tus eventos.");
        var orders = (await repository.ForEvent(eventId, ct)).Where(o => o.Status == "pagada").ToList();
        return new
        {
            Sold = orders.Sum(o => o.Quantity), Revenue = orders.Sum(o => o.Total),
            Sectors = orders.GroupBy(o => new { o.SectorId, o.SectorName }).Select(group => new
            { group.Key.SectorId, group.Key.SectorName, Sold = group.Sum(o => o.Quantity), Revenue = group.Sum(o => o.Total) }),
            Orders = orders.Select(o => o.View())
        };
    }
}
