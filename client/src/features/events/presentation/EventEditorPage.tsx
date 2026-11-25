import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import type { Category, EventInput, EventStatus } from "../domain/event";
import { eventService } from "../composition";
import {
  useAsync,
  dateLabel,
  money,
  timeLabel,
} from "../../../shared/presentation/hooks";
import {
  BackLink,
  Badge,
  Button,
  ErrorState,
  Field,
  Loading,
  PageTitle,
} from "../../../shared/presentation/ui";
import { OrganizerShell } from "../../../shared/presentation/Layout";
const initial: EventInput = {
  title: "",
  description: "",
  date: "",
  venue: "",
  city: "La Paz",
  category: "Conciertos",
  imageUrl: "/images/concierto.jpg",
  status: "borrador",
  sectors: [{ name: "General", price: 0, capacity: 100 }],
};
function localDate(iso: string) {
  const date = new Date(iso);
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}
export function EventEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const existing = useAsync(
    () => (id ? eventService.get(id) : Promise.resolve(undefined)),
    [id],
  );
  const [input, setInput] = useState<EventInput>(initial);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (existing.data) {
      const e = existing.data;
      setInput({
        title: e.title,
        description: e.description,
        date: localDate(e.date),
        venue: e.venue,
        city: e.city,
        category: e.category,
        imageUrl: e.imageUrl,
        status: e.status,
        sectors: e.sectors.map((s) => ({
          id: s.id,
          name: s.name,
          price: s.price,
          capacity: s.capacity,
        })),
      });
    }
  }, [existing.data]);
  function change<K extends keyof EventInput>(key: K, value: EventInput[K]) {
    setInput((old) => ({ ...old, [key]: value }));
  }
  function sectorChange(
    index: number,
    key: "name" | "price" | "capacity",
    value: string,
  ) {
    setInput((old) => ({
      ...old,
      sectors: old.sectors.map((s, i) =>
        i === index
          ? { ...s, [key]: key === "name" ? value : Number(value) }
          : s,
      ),
    }));
  }
  async function save(status: EventStatus) {
    setBusy(true);
    setError("");
    try {
      await eventService.save(
        { ...input, date: new Date(input.date).toISOString(), status },
        id,
      );
      navigate("/organizador", { replace: true });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No pudimos guardar el evento.",
      );
    } finally {
      setBusy(false);
    }
  }
  function next(e: FormEvent) {
    e.preventDefault();
    setError("");
    setStep((n) => Math.min(3, n + 1));
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (existing.loading)
    return (
      <OrganizerShell>
        <Loading />
      </OrganizerShell>
    );
  if (existing.error)
    return (
      <OrganizerShell>
        <ErrorState message={existing.error} retry={existing.reload} />
      </OrganizerShell>
    );
  return (
    <OrganizerShell>
      <BackLink to="/organizador">Mis eventos</BackLink>
      <PageTitle
        eyebrow={id ? "EDITAR EVENTO" : "CREAR UN NUEVO MOMENTO"}
        title={
          step === 1
            ? "Dale forma a tu evento"
            : step === 2
              ? "Un lugar para cada persona"
              : "Revisá antes de publicar"
        }
        description={
          step === 1
            ? "Los detalles que van a hacer que quieran estar ahí."
            : step === 2
              ? "Definí los sectores, precios y cupos disponibles."
              : "Todo listo para salir a la cartelera."
        }
      />
      <div className="editor-progress">
        {["Datos del evento", "Sectores y cupos", "Revisión"].map(
          (label, i) => (
            <button
              disabled={i + 1 > step}
              className={step === i + 1 ? "active" : step > i + 1 ? "done" : ""}
              key={label}
              onClick={() => setStep(i + 1)}
            >
              <span>{step > i + 1 ? <Check size={15} /> : i + 1}</span>
              {label}
            </button>
          ),
        )}
      </div>
      {error && (
        <div className="notice error mb-5" role="alert">
          {error}
        </div>
      )}
      {step < 3 ? (
        <form onSubmit={next} className="editor-form">
          {step === 1 ? (
            <div className="editor-grid">
              <div className="editor-fields">
                <Field label="Nombre del evento">
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    value={input.title}
                    onChange={(e) => change("title", e.target.value)}
                    placeholder="Un nombre que invite a estar ahí"
                  />
                </Field>
                <div className="form-two">
                  <Field label="Fecha y hora (hora local)">
                    <input
                      type="datetime-local"
                      required
                      min={localDate(new Date().toISOString())}
                      value={input.date}
                      onChange={(e) => change("date", e.target.value)}
                    />
                  </Field>
                  <Field label="Categoría">
                    <select
                      value={input.category}
                      onChange={(e) =>
                        change("category", e.target.value as Category)
                      }
                    >
                      {["Conciertos", "Deportes", "Ferias", "Charlas"].map(
                        (c) => (
                          <option key={c}>{c}</option>
                        ),
                      )}
                    </select>
                  </Field>
                </div>
                <div className="form-two">
                  <Field label="Lugar">
                    <input
                      required
                      maxLength={200}
                      value={input.venue}
                      onChange={(e) => change("venue", e.target.value)}
                      placeholder="Teatro, estadio o espacio"
                    />
                  </Field>
                  <Field label="Ciudad">
                    <input
                      required
                      maxLength={100}
                      value={input.city}
                      onChange={(e) => change("city", e.target.value)}
                      placeholder="La Paz"
                    />
                  </Field>
                </div>
                <Field label="Descripción">
                  <textarea
                    required
                    minLength={10}
                    rows={6}
                    maxLength={5000}
                    value={input.description}
                    onChange={(e) => change("description", e.target.value)}
                    placeholder="Contá qué hace especial a este evento. Horarios, propuesta y detalles que ayuden a decidir."
                  />
                </Field>
              </div>
              <div>
                <div className="editor-image-preview">
                  <img
                    src={input.imageUrl || "/images/concierto.jpg"}
                    alt="Vista previa del evento"
                  />
                  <span>
                    <ImagePlus size={17} />
                    La primera impresión cuenta
                  </span>
                </div>
                <Field
                  label="Imagen del evento"
                  hint="Elegí una imagen local o pegá la URL de una imagen."
                >
                  <input
                    required
                    value={input.imageUrl}
                    onChange={(e) => change("imageUrl", e.target.value)}
                    placeholder="/images/concierto.jpg"
                  />
                </Field>
                <div className="image-choices">
                  {["concierto", "deportes", "feria", "charla"].map((img) => (
                    <button
                      type="button"
                      key={img}
                      aria-label={"Usar imagen de " + img}
                      onClick={() =>
                        change("imageUrl", "/images/" + img + ".jpg")
                      }
                      className={input.imageUrl.includes(img) ? "active" : ""}
                    >
                      <img src={"/images/" + img + ".jpg"} alt={img} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="panel">
              <div className="sector-editor-labels">
                <span>NOMBRE DEL SECTOR</span>
                <span>PRECIO (BS)</span>
                <span>CUPO TOTAL</span>
                <span />
              </div>
              {input.sectors.map((s, i) => (
                <div className="sector-editor-row" key={s.id || i}>
                  <Field label="Nombre">
                    <input
                      required
                      maxLength={100}
                      value={s.name}
                      onChange={(e) => sectorChange(i, "name", e.target.value)}
                      placeholder="General"
                    />
                  </Field>
                  <Field label="Precio (Bs)">
                    <input
                      type="number"
                      required
                      min={0}
                      step="0.01"
                      value={s.price}
                      onChange={(e) => sectorChange(i, "price", e.target.value)}
                    />
                  </Field>
                  <Field label="Cupo">
                    <input
                      type="number"
                      required
                      min={1}
                      max={1000000}
                      step={1}
                      value={s.capacity}
                      onChange={(e) =>
                        sectorChange(i, "capacity", e.target.value)
                      }
                    />
                  </Field>
                  <button
                    type="button"
                    className="icon-btn danger"
                    disabled={input.sectors.length <= 1 || !!s.id}
                    aria-label={"Quitar sector " + s.name}
                    title={
                      s.id
                        ? "Los sectores existentes se conservan para proteger las ventas"
                        : "Quitar sector"
                    }
                    onClick={() =>
                      change(
                        "sectors",
                        input.sectors.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() =>
                  change("sectors", [
                    ...input.sectors,
                    { name: "", price: 0, capacity: 100 },
                  ])
                }
              >
                <Plus size={17} />
                Añadir sector
              </Button>
              <div className="notice info mt-6">
                Los cupos se reservan por sector. Las entradas no incluyen
                asientos numerados.
              </div>
            </div>
          )}
          <div className="editor-navigation">
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                step === 1 ? navigate("/organizador") : setStep(1)
              }
            >
              <ArrowLeft size={16} />
              {step === 1 ? "Volver a mis eventos" : "Datos del evento"}
            </Button>
            <Button type="submit">
              {step === 1 ? "Definir sectores" : "Revisar evento"}
              <ArrowRight size={17} />
            </Button>
          </div>
        </form>
      ) : (
        <div className="editor-review-grid">
          <div>
            <div className="order-event-banner">
              <img src={input.imageUrl} alt="" />
              <div>
                <h2>{input.title}</h2>
                <p>
                  {input.category} · {input.city}
                </p>
              </div>
            </div>
            <h3 className="mt-5">
              {dateLabel(new Date(input.date).toISOString())} ·{" "}
              {timeLabel(new Date(input.date).toISOString())}
            </h3>
            <p className="muted mt-2">
              {input.venue} · {input.city}
            </p>
            <p className="description-text mt-5">{input.description}</p>
          </div>
          <div className="panel">
            <p className="eyebrow">ASÍ SE VIVIRÁ TU EVENTO</p>
            <h2 className="mt-3">Resumen de sectores</h2>
            {input.sectors.map((s, i) => (
              <div className="review-sector" key={i}>
                <strong>{s.name}</strong>
                <span>
                  {money(s.price)} · {s.capacity} cupos
                </span>
              </div>
            ))}
            <Badge value={input.status} />
            <p className="muted mt-4 mb-5">
              Al publicar, tu evento aparecerá en la cartelera y podrá recibir
              compras.
            </p>
            {input.status !== "cancelado" && (
              <Button
                className="w-full"
                loading={busy}
                onClick={() => save("publicado")}
              >
                {id && input.status === "publicado"
                  ? "Guardar cambios"
                  : "Publicar evento"}
                <ArrowRight size={17} />
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full mt-3"
              loading={busy}
              onClick={() => save(id ? input.status : "borrador")}
            >
              {id ? "Guardar sin cambiar estado" : "Guardar borrador"}
            </Button>
            <Button
              variant="ghost"
              className="w-full mt-2"
              disabled={busy}
              onClick={() => setStep(1)}
            >
              Seguir editando
            </Button>
          </div>
        </div>
      )}
    </OrganizerShell>
  );
}
