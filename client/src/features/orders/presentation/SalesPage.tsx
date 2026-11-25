import { useParams } from "react-router-dom";
import { Banknote, Ticket, TrendingUp } from "lucide-react";
import { eventService } from "../../events/composition";
import { orderService } from "../composition";
import { useAsync, dateLabel, money } from "../../../shared/presentation/hooks";
import {
  BackLink,
  Empty,
  ErrorState,
  Loading,
  PageTitle,
} from "../../../shared/presentation/ui";
import { OrganizerShell } from "../../../shared/presentation/Layout";
export function SalesPage() {
  const { id = "" } = useParams();
  const event = useAsync(() => eventService.get(id), [id]);
  const sales = useAsync(() => orderService.sales(id), [id]);
  const capacity = event.data?.sectors.reduce((n, s) => n + s.capacity, 0) || 0;
  return (
    <OrganizerShell>
      <BackLink to="/organizador">Mis eventos</BackLink>
      <PageTitle
        eyebrow="VENTAS E INGRESOS"
        title={event.data?.title || "El pulso de tu evento"}
        description="Compras aprobadas e ingresos por sector, en un solo lugar."
      />
      {sales.loading ? (
        <Loading />
      ) : sales.error ? (
        <ErrorState message={sales.error} retry={sales.reload} />
      ) : (
        sales.data && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <span>
                  Entradas vendidas
                  <Ticket size={18} />
                </span>
                <strong>{sales.data.sold}</strong>
                <small>Solo pagos aprobados</small>
              </div>
              <div className="stat-card">
                <span>
                  Recaudación
                  <Banknote size={18} />
                </span>
                <strong>{money(sales.data.revenue)}</strong>
                <small>Ingresos de demostración</small>
              </div>
              <div className="stat-card">
                <span>
                  Ocupación
                  <TrendingUp size={18} />
                </span>
                <strong>
                  {capacity
                    ? Math.round((sales.data.sold / capacity) * 100)
                    : 0}
                  %
                </strong>
                <small>{capacity} cupos totales</small>
              </div>
            </div>
            <div className="panel mb-6">
              <h2>Así van tus sectores</h2>
              {event.data?.sectors.map((sector) => {
                const data = sales.data?.sectors.find(
                  (s) => s.sectorId === sector.id,
                );
                const sold = data?.sold || 0;
                return (
                  <div className="sales-sector" key={sector.id}>
                    <div>
                      <strong>{sector.name}</strong>
                      <span>
                        {sold} / {sector.capacity} entradas ·{" "}
                        {money(data?.revenue || 0)}
                      </span>
                    </div>
                    <div className="progress-track">
                      <span
                        style={{
                          width:
                            Math.min(100, (sold / sector.capacity) * 100) + "%",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <h2 className="mb-4">Compras confirmadas</h2>
            {!sales.data.orders.length ? (
              <Empty
                title="Los primeros encuentros están por llegar"
                description="Las compras aprobadas de este evento se mostrarán aquí."
              />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Orden</th>
                      <th>Fecha</th>
                      <th>Sector</th>
                      <th>Entradas</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.data.orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.id.slice(0, 8).toUpperCase()}</strong>
                        </td>
                        <td>{dateLabel(o.createdAt, true)}</td>
                        <td>{o.sectorName}</td>
                        <td>{o.quantity}</td>
                        <td>
                          <strong>{money(o.total)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      )}
    </OrganizerShell>
  );
}
