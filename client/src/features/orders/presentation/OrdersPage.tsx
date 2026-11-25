import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { orderService } from "../composition";
import { useAsync, money, dateLabel } from "../../../shared/presentation/hooks";
import {
  Badge,
  Empty,
  ErrorState,
  Loading,
  Page,
  PageTitle,
} from "../../../shared/presentation/ui";
export function OrdersPage() {
  const orders = useAsync(() => orderService.list(), []);
  const [status, setStatus] = useState("todas");
  const filtered = orders.data?.filter(
    (o) => status === "todas" || o.status === status,
  );
  return (
    <Page>
      <PageTitle
        eyebrow="TU CUENTA"
        title="Mis compras"
        description="Todos tus planes, en un solo lugar."
        action={<ShoppingBag className="title-icon" size={40} />}
      />
      <div className="filter-pills" aria-label="Estado de compra">
        {[
          { key: "todas", label: "Todas" },
          { key: "pagada", label: "Pagadas" },
          { key: "pendiente", label: "Pendientes" },
          { key: "rechazada", label: "Rechazadas" },
          { key: "cancelada", label: "Canceladas" },
        ].map((s) => (
          <button
            aria-pressed={status === s.key}
            key={s.key}
            className={status === s.key ? "active" : ""}
            onClick={() => setStatus(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {orders.loading ? (
        <Loading />
      ) : orders.error ? (
        <ErrorState message={orders.error} retry={orders.reload} />
      ) : !filtered?.length ? (
        <Empty
          title="Tu próxima historia todavía está por empezar"
          description={
            status === "todas"
              ? "Explorá los eventos y encontrá ese plan que te mueve."
              : "Todavía no tenés compras con este estado."
          }
          action={
            <Link to="/" className="btn btn-dark">
              Explorar eventos
              <ArrowRight size={18} />
            </Link>
          }
        />
      ) : (
        <div className="orders-list">
          {filtered.map((order) => (
            <Link
              to={"/compras/" + order.id}
              className="order-row"
              key={order.id}
            >
              <img src={order.imageUrl || "/images/concierto.jpg"} alt="" />
              <div className="order-row-main">
                <h3>{order.eventTitle?.trim() || "Compra de entradas"}</h3>
                <p>
                  {order.quantity}{" "}
                  {order.quantity === 1 ? "entrada" : "entradas"} ·{" "}
                  {order.sectorName?.trim() || "Sector por confirmar"}
                </p>
                <small>Compra del {dateLabel(order.createdAt, true)}</small>
              </div>
              <Badge value={order.status} />
              <strong>{money(order.total)}</strong>
              <ArrowRight size={20} />
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
