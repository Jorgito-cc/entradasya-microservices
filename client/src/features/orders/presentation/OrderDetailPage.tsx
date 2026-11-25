import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowRight, Check, Clock3, Mail, RefreshCw, X } from "lucide-react";
import { orderService } from "../composition";
import {
  useAsync,
  money,
  dateLabel,
  timeLabel,
} from "../../../shared/presentation/hooks";
import {
  BackLink,
  Badge,
  Button,
  ErrorState,
  Loading,
  Page,
} from "../../../shared/presentation/ui";
import { TicketCard } from "../../tickets/presentation/TicketCard";
export function OrderDetailPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const order = useAsync(() => orderService.get(id), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function retry() {
    setBusy(true);
    setError("");
    try {
      order.setData(await orderService.retry(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos reintentar.");
    } finally {
      setBusy(false);
    }
  }
  if (order.loading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (order.error || !order.data)
    return (
      <Page>
        <BackLink to="/compras">Mis compras</BackLink>
        <ErrorState
          message={order.error || "Compra no encontrada."}
          retry={order.reload}
        />
      </Page>
    );
  const o = order.data;
  const justPurchased = !!(location.state as { justPurchased?: boolean } | null)
    ?.justPurchased;
  return (
    <Page className="order-detail-page">
      <BackLink to="/compras">Mis compras</BackLink>
      {justPurchased && (
        <div
          className={
            "confirmation-heading " + (o.status === "pagada" ? "success" : "")
          }
        >
          <div className="confirmation-icon">
            {o.status === "pagada" ? (
              <Check size={38} />
            ) : o.status === "rechazada" ? (
              <X size={35} />
            ) : (
              <Clock3 size={35} />
            )}
          </div>
          <Badge value={o.status} />
          <h1>
            {o.status === "pagada"
              ? "¡Nos vemos en el evento!"
              : o.status === "rechazada"
                ? "No pudimos confirmar tu compra"
                : "Tu compra se está preparando"}
          </h1>
          <p>
            {o.status === "pagada"
              ? "Tu próximo momento ya está confirmado."
              : o.status === "rechazada"
                ? "Revisá el motivo y elegí tus entradas nuevamente."
                : "Podés recuperar la operación sin generar una compra duplicada."}
          </p>
        </div>
      )}
      <div className="page-title">
        <div>
          <p className="eyebrow">ORDEN · {o.id.slice(0, 8).toUpperCase()}</p>
          <h1>{justPurchased ? "Tu compra" : "Detalle de compra"}</h1>
        </div>
        <Badge value={o.status} />
      </div>
      {o.status === "pagada" && (!o.notificationSent || o.deliveryPending) && (
        <div className="notice warning mb-6">
          <Mail size={22} />
          <div>
            <strong>
              Tu compra es válida. La entrega tiene pasos pendientes.
            </strong>
            <p>
              Podés recuperar tus entradas y reintentar el correo desde aquí.
            </p>
          </div>
          <Button variant="outline" loading={busy} onClick={retry}>
            Reintentar
          </Button>
        </div>
      )}
      {error && (
        <div className="notice error mb-5" role="alert">
          {error}
        </div>
      )}
      <div className="order-detail-grid">
        <div>
          <div className="order-event-banner">
            <img src={o.imageUrl || "/images/concierto.jpg"} alt="" />
            <div>
              <h2>{o.eventTitle?.trim() || "Compra de entradas"}</h2>
              <p>
                {dateLabel(o.eventDate, true)} · {timeLabel(o.eventDate)} ·{" "}
                {o.city}
              </p>
            </div>
          </div>
          {o.status === "pagada" && (
            <>
              <h2 className="mt-8 mb-4">Tus entradas</h2>
              {o.tickets?.length ? (
                <div className="ticket-grid compact">
                  {o.tickets.map((t, i) => (
                    <TicketCard key={t.id} ticket={t} index={i + 1} />
                  ))}
                </div>
              ) : (
                <div className="panel">
                  <h3>Estamos preparando tus entradas</h3>
                  <p className="muted mt-2">
                    El pago está confirmado. Recuperá la emisión de tus PDF y
                    códigos QR.
                  </p>
                  <Button className="mt-4" onClick={retry} loading={busy}>
                    <RefreshCw size={17} />
                    Recuperar entradas
                  </Button>
                </div>
              )}
            </>
          )}
          {o.status === "rechazada" && (
            <div className="panel mt-5">
              <h3>Podés intentarlo de nuevo</h3>
              <p className="muted mt-2">
                {o.failureReason ||
                  "La compra no pudo completarse. Revisá la disponibilidad del evento y elegí tus entradas nuevamente."}
              </p>
              <Link className="btn btn-dark mt-5" to={"/eventos/" + o.eventId}>
                Elegir mis entradas
                <ArrowRight size={18} />
              </Link>
            </div>
          )}
          {o.status === "pendiente" && (
            <div className="panel mt-5">
              <h3>Terminemos esta compra</h3>
              <p className="muted mt-2">
                Reintentá la operación para recuperar su estado. No se duplicará
                el pedido.
              </p>
              <Button className="mt-4" onClick={retry} loading={busy}>
                <RefreshCw size={17} />
                Recuperar compra
              </Button>
            </div>
          )}
        </div>
        <aside className="order-summary">
          <div className="summary-body">
            <p className="eyebrow">RESUMEN DE TU COMPRA</p>
            <h2>{o.eventTitle?.trim() || "Compra de entradas"}</h2>
            <p className="muted">
              {dateLabel(o.eventDate)} · {timeLabel(o.eventDate)}
            </p>
            <p className="muted mt-1">
              {o.venue} · {o.city}
            </p>
            <div className="summary-line">
              <span>
                {o.sectorName?.trim() || "Sector por confirmar"} × {o.quantity}
              </span>
              <strong>{money(o.total)}</strong>
            </div>
            <div className="summary-total">
              <span>Total</span>
              <strong>{money(o.total)}</strong>
            </div>
            <p className="secure-note">
              Compra del {dateLabel(o.createdAt, true)}
              <br />
              Cada entrada tiene un QR individual de un solo uso.
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
