import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CalendarDays,
  Download,
  Expand,
  MapPin,
  Ticket as TicketIcon,
  X,
} from "lucide-react";
import type { Ticket } from "../domain/ticket";
import { ticketService } from "../composition";
import { dateLabel, timeLabel } from "../../../shared/presentation/hooks";
import { Button } from "../../../shared/presentation/ui";
export function TicketCard({
  ticket,
  index = 1,
}: {
  ticket: Ticket;
  index?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  async function download() {
    setBusy(true);
    setError("");
    try {
      await ticketService.download(ticket.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo descargar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="ticket-card">
      <div className="ticket-top">
        <span className="ticket-wordmark">
          <TicketIcon size={19} />
          EntradasYa
        </span>
        <span>ENTRADA {String(index).padStart(2, "0")}</span>
      </div>
      <div className="ticket-card-main">
        <p className="eyebrow">EL MOMENTO ES TUYO</p>
        <h3>{ticket.eventTitle}</h3>
        <p>
          <CalendarDays size={15} />
          {dateLabel(ticket.eventDate, true)} · {timeLabel(ticket.eventDate)}
        </p>
        <p>
          <MapPin size={15} />
          {ticket.venue} · {ticket.city}
        </p>
        <span className="badge mt-3">{ticket.sectorName}</span>
      </div>
      <div className="ticket-tear" />
      <div className="ticket-qr-section">
        <button
          className="ticket-qr"
          aria-label="Ampliar código QR"
          onClick={() => dialog.current?.showModal()}
        >
          <QRCodeSVG value={ticket.code} size={150} level="M" marginSize={1} />
          <span>
            <Expand size={13} />
            Ampliar QR
          </span>
        </button>
        <div className="ticket-qr-info">
          <strong>Mostralo en la puerta</strong>
          <p>Un solo uso. Guardá este código para vos.</p>
          <code>{ticket.code}</code>
        </div>
      </div>
      <div className="ticket-card-footer">
        <Button
          variant="outline"
          className="w-full"
          loading={busy}
          onClick={download}
        >
          <Download size={16} />
          Descargar PDF
        </Button>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
      </div>
      <dialog
        ref={dialog}
        className="qr-dialog"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <button
          className="dialog-close"
          aria-label="Cerrar QR"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>{ticket.eventTitle}</h2>
        <p>{ticket.sectorName} · Entrada individual</p>
        <QRCodeSVG value={ticket.code} size={280} level="M" marginSize={3} />
        <code>{ticket.code}</code>
        <p className="secure-note">Brillo alto. Código listo. ¡A vivirlo!</p>
      </dialog>
    </article>
  );
}
