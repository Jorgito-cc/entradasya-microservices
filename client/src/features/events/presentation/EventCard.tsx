import { ArrowUpRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { EventItem } from "../domain/event";
import { money, dateLabel } from "../../../shared/presentation/hooks";
export function EventCard({ event }: { event: EventItem }) {
  const price = event.sectors.length
    ? Math.min(...event.sectors.map((s) => s.price))
    : 0;
  const available = event.sectors.some((s) => s.available > 0);
  return (
    <Link to={"/eventos/" + event.id} className="event-card group">
      <div className="event-card-image">
        <img
          src={event.imageUrl || "/images/concierto.jpg"}
          alt=""
          loading="lazy"
        />
        <span className="category-badge">{event.category}</span>
        <span className="event-card-arrow">
          <ArrowUpRight size={21} />
        </span>
      </div>
      <div className="event-card-body">
        <div className="event-date">
          {dateLabel(event.date, true)} <span>· {event.city}</span>
        </div>
        <h3>{event.title}</h3>
        <p className="event-venue">
          <MapPin size={14} />
          {event.venue}
        </p>
        <div className="event-card-bottom">
          <span>
            {available ? "Desde" : "Entradas"}{" "}
            <strong>{available ? money(price) : "Agotadas"}</strong>
          </span>
          <span className={"availability-dot " + (!available ? "soldout" : "")}>
            {available ? "Disponible" : "Agotado"}
          </span>
        </div>
      </div>
    </Link>
  );
}
