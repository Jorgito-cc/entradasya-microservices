import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  Edit3,
  Plus,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { eventService } from "../composition";
import type { EventItem, EventStatus } from "../domain/event";
import { useAsync, dateLabel } from "../../../shared/presentation/hooks";
import {
  Badge,
  Button,
  Empty,
  ErrorState,
  Loading,
  PageTitle,
} from "../../../shared/presentation/ui";
import { OrganizerShell } from "../../../shared/presentation/Layout";
export function OrganizerPage() {
  const events = useAsync(() => eventService.mine(), []);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<EventItem | null>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (
      confirm &&
      confirmationDialog.current &&
      !confirmationDialog.current.open
    ) {
      confirmationDialog.current.showModal();
    }
  }, [confirm]);
  async function status(event: EventItem, value: EventStatus) {
    setBusy(event.id);
    setError("");
    try {
      await eventService.status(event.id, value);
      setConfirm(null);
      events.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo actualizar.");
    } finally {
      setBusy("");
    }
  }
  return (
    <OrganizerShell>
      <PageTitle
        eyebrow="DALE LUGAR A TU IDEA"
        title="Mis eventos"
        description="Creá encuentros que se conviertan en historias."
        action={
          <Link className="btn btn-dark" to="/organizador/nuevo">
            <Plus size={18} />
            Crear evento
          </Link>
        }
      />
      {events.loading ? (
        <Loading />
      ) : events.error ? (
        <ErrorState message={events.error} retry={events.reload} />
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>
                En cartelera
                <CalendarDays size={18} />
              </span>
              <strong>
                {events.data?.filter((e) => e.status === "publicado").length ||
                  0}
              </strong>
              <small>Eventos publicados</small>
            </div>
            <div className="stat-card">
              <span>
                Eventos creados
                <Ticket size={18} />
              </span>
              <strong>{events.data?.length || 0}</strong>
              <small>Todos tus encuentros</small>
            </div>
            <div className="stat-card">
              <span>
                Cupos disponibles
                <Users size={18} />
              </span>
              <strong>
                {events.data
                  ?.filter((e) => e.status === "publicado")
                  .reduce(
                    (n, e) =>
                      n + e.sectors.reduce((sum, s) => sum + s.available, 0),
                    0,
                  ) || 0}
              </strong>
              <small>En eventos publicados</small>
            </div>
          </div>
          {error && (
            <div className="notice error mb-5" role="alert">
              {error}
            </div>
          )}
          {!events.data?.length ? (
            <Empty
              title="Todo gran evento empieza con una idea"
              description="Creá tu primer evento, definí los sectores y compartilo con tu ciudad."
              action={
                <Link className="btn btn-dark" to="/organizador/nuevo">
                  <Plus size={18} />
                  Crear mi primer evento
                </Link>
              }
            />
          ) : (
            <div className="organizer-event-list">
              {events.data.map((event) => (
                <article key={event.id} className="organizer-event-card">
                  <img src={event.imageUrl || "/images/concierto.jpg"} alt="" />
                  <div className="organizer-event-info">
                    <Badge value={event.status} />
                    <h3>{event.title}</h3>
                    <p>
                      {dateLabel(event.date, true)} · {event.city}
                    </p>
                    <small>
                      {event.sectors.reduce((n, s) => n + s.available, 0)} cupos
                      disponibles · {event.sectors.length} sectores
                    </small>
                  </div>
                  <div className="organizer-event-actions">
                    <Link
                      to={"/organizador/eventos/" + event.id + "/ventas"}
                      className="btn btn-outline btn-small"
                    >
                      <BarChart3 size={16} />
                      Ver ventas
                    </Link>
                    <Link
                      to={"/organizador/eventos/" + event.id + "/editar"}
                      className="icon-btn"
                      aria-label={"Editar " + event.title}
                    >
                      <Edit3 size={18} />
                    </Link>
                    {event.status === "borrador" && (
                      <Button
                        variant="lime"
                        className="btn-small"
                        loading={busy === event.id}
                        onClick={() => status(event, "publicado")}
                      >
                        <Check size={16} />
                        Publicar
                      </Button>
                    )}
                    {event.status === "publicado" && (
                      <button
                        className="icon-btn danger"
                        aria-label={"Cancelar " + event.title}
                        onClick={() => setConfirm(event)}
                      >
                        <X size={18} />
                      </button>
                    )}
                    <Link
                      to={"/eventos/" + event.id}
                      className="icon-btn"
                      aria-label={"Ver " + event.title}
                    >
                      <ArrowUpRight size={18} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {confirm && (
        <dialog
          ref={confirmationDialog}
          className="confirmation-modal"
          aria-labelledby="cancel-title"
          onClose={() => setConfirm(null)}
        >
          <button
            className="dialog-close"
            aria-label="Cerrar confirmación"
            onClick={() => setConfirm(null)}
          >
            <X size={22} />
          </button>
          <p className="eyebrow">CANCELAR EVENTO</p>
          <h2 id="cancel-title">¿Cancelar {confirm.title}?</h2>
          <p>
            El evento dejará de aceptar compras. Las ventas y entradas emitidas
            quedarán registradas.
          </p>
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Volver
            </Button>
            <Button
              loading={busy === confirm.id}
              onClick={() => status(confirm, "cancelado")}
            >
              Cancelar evento
              <ArrowRight size={17} />
            </Button>
          </div>
        </dialog>
      )}
    </OrganizerShell>
  );
}
