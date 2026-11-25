import { Link } from "react-router-dom";
import { ArrowRight, Ticket } from "lucide-react";
import { ticketService } from "../composition";
import { useAsync } from "../../../shared/presentation/hooks";
import {
  Empty,
  ErrorState,
  Loading,
  Page,
  PageTitle,
} from "../../../shared/presentation/ui";
import { TicketCard } from "./TicketCard";
export function TicketsPage() {
  const tickets = useAsync(() => ticketService.list(), []);
  return (
    <Page>
      <PageTitle
        eyebrow="A UN QR DE ESTAR AHÍ"
        title="Mis entradas"
        description="Guardalas, descargalas y preparate para vivirlo."
        action={<Ticket className="title-icon" size={42} />}
      />
      {tickets.loading ? (
        <Loading />
      ) : tickets.error ? (
        <ErrorState message={tickets.error} retry={tickets.reload} />
      ) : !tickets.data?.length ? (
        <Empty
          title="Acá van tus próximos momentos"
          description="Cuando completes una compra, tus entradas aparecerán aquí con su QR y PDF."
          action={
            <Link to="/" className="btn btn-dark">
              Encontrar un evento
              <ArrowRight size={18} />
            </Link>
          }
        />
      ) : (
        <div className="ticket-grid">
          {tickets.data.map((ticket, i) => (
            <TicketCard ticket={ticket} key={ticket.id} index={i + 1} />
          ))}
        </div>
      )}
    </Page>
  );
}
