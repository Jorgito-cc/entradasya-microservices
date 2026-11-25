import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { eventService } from "../composition";
import {
  useAsync,
  dateLabel,
  timeLabel,
  money,
} from "../../../shared/presentation/hooks";
import {
  BackLink,
  ErrorState,
  Loading,
  Page,
} from "../../../shared/presentation/ui";
export function EventPage() {
  const { id = "" } = useParams();
  const event = useAsync(() => eventService.get(id), [id]);
  const [selected, setSelected] = useState("");
  const [quantity, setQuantity] = useState(1);
  if (event.loading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (event.error || !event.data)
    return (
      <Page>
        <BackLink to="/">Volver a explorar</BackLink>
        <ErrorState
          message={event.error || "Evento no encontrado."}
          retry={event.reload}
        />
      </Page>
    );
  const e = event.data;
  const sector =
    e.sectors.find((s) => s.id === selected) ||
    e.sectors.find((s) => s.available > 0) ||
    e.sectors[0];
  const canBuy =
    e.status === "publicado" &&
    new Date(e.date) > new Date() &&
    !!sector &&
    sector.available > 0;
  const max = Math.min(6, sector?.available || 0);
  return (
    <Page className="event-page">
      <BackLink to="/">Volver a explorar</BackLink>
      <div className="event-detail-cover">
        <img src={e.imageUrl || "/images/concierto.jpg"} alt={e.title} />
        <div className="event-detail-shade" />
        <div>
          <span className="tag-glass">{e.category}</span>
          <h1>{e.title}</h1>
          <p>
            <MapPin size={18} />
            {e.venue} · {e.city}
          </p>
        </div>
      </div>
      <div className="event-detail-grid">
        <div>
          <div className="event-facts">
            <div>
              <CalendarDays size={22} />
              <span>
                FECHA<strong>{dateLabel(e.date)}</strong>
              </span>
            </div>
            <div>
              <Clock3 size={22} />
              <span>
                HORA<strong>{timeLabel(e.date)} · Bolivia</strong>
              </span>
            </div>
          </div>
          <section className="detail-about">
            <p className="eyebrow">UN PLAN QUE SE SIENTE</p>
            <h2>Sobre el evento</h2>
            <p className="description-text">{e.description}</p>
          </section>
          <div className="event-advice">
            <ShieldCheck size={25} />
            <div>
              <h3>Tu entrada, siempre con vos</h3>
              <p>
                Recibís un QR individual por entrada y un PDF para descargar.
                Encontralos en tu cuenta después de comprar.
              </p>
            </div>
          </div>
        </div>
        <aside className="purchase-panel">
          <div className="purchase-panel-heading">
            <span className="eyebrow">HACÉ TUYO EL MOMENTO</span>
            <Ticket size={22} />
          </div>
          <h2>Elegí tu lugar</h2>
          <p className="muted mt-2">Un sector. Tu gente. Un gran plan.</p>
          <div className="sector-options">
            {e.sectors.map((s) => (
              <button
                key={s.id}
                className={
                  "sector-option " + (sector?.id === s.id ? "selected" : "")
                }
                disabled={!s.available}
                onClick={() => {
                  setSelected(s.id);
                  setQuantity(1);
                }}
              >
                <span className="radio-circle">
                  {sector?.id === s.id && <span />}
                </span>
                <span>
                  <strong>{s.name}</strong>
                  <small>
                    {s.available > 0 ? s.available + " disponibles" : "Agotado"}
                  </small>
                </span>
                <strong>{money(s.price)}</strong>
              </button>
            ))}
          </div>
          <div className="quantity-row">
            <span>
              Entradas <small>Máximo 6 por compra</small>
            </span>
            <div className="stepper">
              <button
                aria-label="Restar entrada"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
              >
                <Minus size={16} />
              </button>
              <strong>{quantity}</strong>
              <button
                aria-label="Sumar entrada"
                onClick={() => setQuantity((q) => Math.min(max, q + 1))}
                disabled={quantity >= max}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div className="purchase-total">
            <span>Total</span>
            <strong>{money((sector?.price || 0) * quantity)}</strong>
          </div>
          {canBuy ? (
            <Link
              className="btn btn-dark w-full"
              to={
                "/compra/" +
                e.id +
                "?sector=" +
                sector.id +
                "&cantidad=" +
                quantity
              }
            >
              Continuar con la compra
              <ArrowRight size={18} />
            </Link>
          ) : (
            <button className="btn btn-dark w-full" disabled>
              {e.status === "cancelado"
                ? "Evento cancelado"
                : new Date(e.date) <= new Date()
                  ? "Este evento ya pasó"
                  : "Entradas agotadas"}
            </button>
          )}
          <p className="secure-note">
            <Check size={14} /> QR único por entrada · Sin asientos numerados
          </p>
        </aside>
      </div>
    </Page>
  );
}
