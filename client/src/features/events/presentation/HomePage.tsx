import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  MapPin,
  Mic2,
  Search,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  Presentation,
} from "lucide-react";
import { motion } from "motion/react";
import { eventService } from "../composition";
import {
  useAsync,
  useDebounce,
  dateLabel,
  timeLabel,
} from "../../../shared/presentation/hooks";
import {
  Empty,
  ErrorState,
  Loading,
  Page,
} from "../../../shared/presentation/ui";
import { EventCard } from "./EventCard";
const categories = [
  { name: "Todos", icon: Sparkles },
  { name: "Conciertos", icon: Mic2 },
  { name: "Deportes", icon: Trophy },
  { name: "Ferias", icon: Users },
  { name: "Charlas", icon: Presentation },
];
export function HomePage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("Todos");
  const debounced = useDebounce(search);
  const catalog = useRef<HTMLElement>(null);
  const featured = useAsync(() => eventService.list(), []);
  const events = useAsync(
    () =>
      eventService.list({
        search: debounced,
        category: category === "Todos" ? "" : category,
        city,
      }),
    [debounced, category, city],
  );
  const highlight =
    featured.data?.find(
      (e) => e.id === "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    ) || featured.data?.[0];
  const cities = [...new Set((featured.data || []).map((e) => e.city))];
  function explore() {
    catalog.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <Page className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <span className="hero-kicker">
            <span className="live-dot" /> PLANES REALES. MOMENTOS INCREÍBLES.
          </span>
          <h1>
            Hay planes.
            <br />Y hay <span className="hero-underline">momentos.</span>
            <Sparkles className="headline-spark" size={43} strokeWidth={1.4} />
          </h1>
          <p>
            Ese concierto. Esa final. Ese encuentro.
            <br />
            Encontrá lo que te mueve y vivilo de cerca.
          </p>
          <div className="hero-actions">
            <button className="btn btn-dark" onClick={explore}>
              Encontrá tu próximo plan
              <ArrowUpRight size={20} />
            </button>
            <a href="#como-funciona" className="hero-how">
              Así de fácil <ArrowDown size={16} />
            </a>
          </div>
          <div className="hero-trust">
            <span>
              <Check size={14} /> Tu entrada al instante
            </span>
            <span>
              <Check size={14} /> QR único, acceso simple
            </span>
          </div>
        </div>
        <div className="hero-visual">
          {highlight ? (
            <Link to={"/eventos/" + highlight.id} className="hero-event">
              <img
                src={highlight.imageUrl || "/images/concierto.jpg"}
                alt={highlight.title}
              />
              <div className="hero-photo-shade" />
              <div className="hero-photo-top">
                <span className="tag-glass">EL PLAN DESTACADO</span>
                <span className="round-glass">
                  <ArrowUpRight size={24} />
                </span>
              </div>
              <div className="hero-event-content">
                <span className="hero-event-category">
                  {highlight.category} · {highlight.city}
                </span>
                <h2>{highlight.title}</h2>
                <p>
                  <CalendarDays size={16} />
                  {dateLabel(highlight.date, true)} ·{" "}
                  {timeLabel(highlight.date)}
                </p>
              </div>
            </Link>
          ) : (
            <div className="hero-event hero-loading">
              <Ticket size={75} />
              <p>Tu próximo momento está por llegar.</p>
            </div>
          )}
          <motion.div
            className="floating-ticket"
            initial={{ rotate: 5, y: 10 }}
            animate={{ rotate: -5, y: 0 }}
            transition={{ duration: 1 }}
          >
            <div className="floating-ticket-icon">
              <Ticket size={29} />
            </div>
            <div>
              <span>EL MEJOR LUGAR ES</span>
              <strong>estar ahí.</strong>
            </div>
            <div className="ticket-perforation" />
            <ArrowUpRight size={23} />
          </motion.div>
          <div className="hero-sticker">
            SALÍ.
            <br />
            VIVILO.
            <br />
            <span>REPETÍ.</span>
          </div>
        </div>
      </section>
      <div className="ticker-strip" aria-hidden="true">
        <span>MENOS «ALGÚN DÍA»</span>
        <Sparkles size={17} />
        <span>MÁS «YO ESTUVE AHÍ»</span>
        <Sparkles size={17} />
        <span>TU CIUDAD ESTÁ PASANDO</span>
        <Sparkles size={17} />
        <span>MENOS «ALGÚN DÍA»</span>
      </div>
      <section ref={catalog} id="eventos" className="catalog-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ELEGÍ TU PRÓXIMO MOMENTO</p>
            <h2>
              Lo que se viene<span className="lime-dot">.</span>
            </h2>
          </div>
          <p>Un plan para cada versión de vos.</p>
        </div>
        <div className="catalog-tools">
          <div className="search-field">
            <Search size={20} />
            <input
              aria-label="Buscar eventos"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Artista, evento o lo que te guste…"
            />
          </div>
          <div className="city-field">
            <MapPin size={18} />
            <select
              aria-label="Filtrar por ciudad"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            >
              <option value="">Todas las ciudades</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </div>
        </div>
        <div className="category-tabs" role="group" aria-label="Categorías">
          {categories.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => setCategory(name)}
              className={category === name ? "active" : ""}
              aria-pressed={category === name}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
        </div>
        {events.loading ? (
          <Loading />
        ) : events.error ? (
          <ErrorState message={events.error} retry={events.reload} />
        ) : events.data?.length ? (
          <>
            <div className="results-caption">
              {events.data.length}{" "}
              {events.data.length === 1
                ? "plan para descubrir"
                : "planes para descubrir"}
            </div>
            <div className="event-grid">
              {events.data.map((event, i) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(i * 0.04, 0.2) }}
                >
                  <EventCard event={event} />
                </motion.div>
              ))}
            </div>
          </>
        ) : (
          <Empty
            title="Ese plan todavía no aparece"
            description="Probá con otra búsqueda, categoría o ciudad."
            action={
              <button
                className="btn btn-outline"
                onClick={() => {
                  setSearch("");
                  setCity("");
                  setCategory("Todos");
                }}
              >
                Ver todos los eventos
              </button>
            }
          />
        )}
      </section>
      <section className="how-section" id="como-funciona">
        <div>
          <p className="eyebrow">DEL «VAMOS» AL «ESTAMOS»</p>
          <h2>
            Tu próximo plan,
            <br />
            sin dar tantas vueltas.
          </h2>
          <Link to="/registro" className="text-link">
            Creá tu cuenta <ArrowRight size={18} />
          </Link>
        </div>
        <div className="how-steps">
          {[
            {
              n: "01",
              title: "Encontrá lo que te mueve",
              text: "Explorá eventos, descubrí un lugar y elegí con quién compartirlo.",
            },
            {
              n: "02",
              title: "Hacé lugar en tu agenda",
              text: "Elegí tu sector y la cantidad de entradas. Confirmá tu compra en pocos pasos.",
            },
            {
              n: "03",
              title: "Mostrá tu QR. Y vivilo.",
              text: "Tu entrada queda en tu cuenta. Descargala o presentá el QR desde tu celular.",
            },
          ].map((step) => (
            <div className="how-step" key={step.n}>
              <span>{step.n}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      {highlight && (
        <section className="closing-banner">
          <div>
            <span className="eyebrow">NO LO DEJES PARA DESPUÉS</span>
            <h2>
              La próxima historia
              <br />
              empieza con una entrada.
            </h2>
          </div>
          <Link to={"/eventos/" + highlight.id} className="btn btn-lime">
            Quiero estar ahí <ArrowUpRight size={21} />
          </Link>
          <span className="banner-outline" aria-hidden="true">
            <Ticket size={180} strokeWidth={0.7} />
          </span>
        </section>
      )}
    </Page>
  );
}
