import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CreditCard,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { eventService } from "../../events/composition";
import { orderService } from "../composition";
import { useSession } from "../../auth/presentation/session";
import {
  useAsync,
  money,
  dateLabel,
  timeLabel,
} from "../../../shared/presentation/hooks";
import {
  BackLink,
  Button,
  ErrorState,
  Field,
  Loading,
  Page,
} from "../../../shared/presentation/ui";
export function CheckoutPage() {
  const { eventId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const event = useAsync(() => eventService.get(eventId), [eventId]);
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const e = event.data;
  const sector =
    e?.sectors.find((s) => s.id === params.get("sector")) ||
    e?.sectors.find((s) => s.available > 0);
  const quantity = Math.max(
    1,
    Math.min(6, Number(params.get("cantidad")) || 1),
  );
  async function buy(ev: FormEvent) {
    ev.preventDefault();
    if (!sector) return;
    setBusy(true);
    setError("");
    const input = { eventId, sectorId: sector.id, quantity, cardLast4: last4 };
    const signature = JSON.stringify(input);
    const storageKey = "entradasya.checkout." + user?.id;
    let key = crypto.randomUUID();
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (saved?.signature === signature) key = saved.key;
    } catch {}
    sessionStorage.setItem(storageKey, JSON.stringify({ signature, key }));
    try {
      const order = await orderService.create(input, key);
      sessionStorage.removeItem(storageKey);
      navigate("/compras/" + order.id, {
        replace: true,
        state: { justPurchased: true },
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos completar la compra.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (event.loading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (event.error || !e)
    return (
      <Page>
        <ErrorState
          message={event.error || "Evento no encontrado."}
          retry={event.reload}
        />
      </Page>
    );
  const invalid =
    !sector ||
    sector.available < quantity ||
    e.status !== "publicado" ||
    new Date(e.date) <= new Date();
  return (
    <Page className="checkout-page">
      <BackLink to={"/eventos/" + eventId}>Cambiar mis entradas</BackLink>
      <div className="progress-steps">
        <span className="done">
          <Check size={13} /> Entradas
        </span>
        <ChevronRight size={14} />
        <span className="active">
          <b>2</b> Confirmación
        </span>
        <ChevronRight size={14} />
        <span>
          <b>3</b> Listo
        </span>
      </div>
      <div className="page-title">
        <div>
          <p className="eyebrow">A UN PASO DE ESTAR AHÍ</p>
          <h1>
            Confirmá tu compra<span className="lime-dot">.</span>
          </h1>
          <p className="muted mt-3">Tu próximo momento ya tiene lugar.</p>
        </div>
        <ShieldCheck className="checkout-shield" size={45} />
      </div>
      <div className="checkout-grid">
        <form onSubmit={buy}>
          <section className="panel">
            <div className="panel-heading">
              <h2>
                <CreditCard size={22} />
                Pago de prueba
              </h2>
              <span className="badge badge-pendiente">SIMULACIÓN</span>
            </div>
            <p className="muted">
              No se realizará ningún cobro real. Solo necesitamos los últimos
              cuatro dígitos ficticios.
            </p>
            <Field label="Comprador">
              <input value={user?.name || ""} readOnly autoComplete="name" />
            </Field>
            <Field label="Correo de confirmación">
              <input value={user?.email || ""} readOnly type="email" />
            </Field>
            <Field
              label="Últimos 4 dígitos de una tarjeta ficticia"
              hint="Ingresá 4242 para aprobar o 0000 para simular un rechazo."
            >
              <div className="card-input">
                <CreditCard size={19} />
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  minLength={4}
                  maxLength={4}
                  placeholder="4242"
                  value={last4}
                  onChange={(ev) =>
                    setLast4(ev.target.value.replace(/\D/g, ""))
                  }
                />
                <span>••••</span>
              </div>
            </Field>
            <div className="notice info">
              <LockKeyhole size={19} />
              <p>
                Es una demostración. Usá únicamente cuatro dígitos ficticios.
              </p>
            </div>
          </section>
          {invalid && (
            <div className="notice error mt-4">
              Este sector ya no tiene la disponibilidad solicitada o el evento
              no está disponible. Volvé a elegir tus entradas.
            </div>
          )}
          {error && (
            <div className="notice error mt-4" role="alert">
              {error}
            </div>
          )}
          <Button loading={busy} disabled={invalid} className="w-full mt-5">
            {busy
              ? "Confirmando tu momento…"
              : "Confirmar compra · " + money((sector?.price || 0) * quantity)}
            <ArrowRight size={18} />
          </Button>
          <p className="secure-note">
            Al confirmar, tus entradas se guardan en tu cuenta.
          </p>
        </form>
        <aside className="order-summary">
          <img className="summary-image" src={e.imageUrl} alt="" />
          <div className="summary-body">
            <p className="eyebrow">TU PLAN, CONFIRMADO</p>
            <h2>{e.title}</h2>
            <p className="muted">
              {dateLabel(e.date)} · {timeLabel(e.date)}
            </p>
            <p className="muted mt-1">
              {e.venue} · {e.city}
            </p>
            <div className="summary-line">
              <span>
                {sector?.name} × {quantity}
              </span>
              <strong>{money((sector?.price || 0) * quantity)}</strong>
            </div>
            <div className="summary-total">
              <span>Total</span>
              <strong>{money((sector?.price || 0) * quantity)}</strong>
            </div>
            <p className="secure-note">
              <Check size={14} /> Un PDF y un QR único por entrada.
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
