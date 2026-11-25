import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Camera,
  CameraOff,
  Check,
  Clock3,
  DoorOpen,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  X,
} from "lucide-react";
import type { IScannerControls } from "@zxing/browser";
import type { CheckinResult } from "../domain/checkin";
import { checkinService } from "../composition";
import { eventService } from "../../events/composition";
import {
  useAsync,
  dateLabel,
  timeLabel,
} from "../../../shared/presentation/hooks";
import {
  Button,
  Empty,
  ErrorState,
  Field,
  Loading,
  Page,
  PageTitle,
} from "../../../shared/presentation/ui";
export function CheckinPage() {
  const events = useAsync(() => eventService.list(), []);
  const [eventId, setEventId] = useState("");
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [result, setResult] = useState<CheckinResult>();
  const video = useRef<HTMLVideoElement>(null);
  const processing = useRef(false);
  const stats = useAsync(
    () =>
      eventId ? checkinService.stats(eventId) : Promise.resolve(undefined),
    [eventId],
  );
  useEffect(() => {
    if (!eventId && events.data?.length) setEventId(events.data[0].id);
  }, [events.data, eventId]);
  const reloadStats = stats.reload;
  const validate = useCallback(
    async (value: string) => {
      if (!eventId || !value.trim() || processing.current) return;
      processing.current = true;
      setBusy(true);
      setError("");
      setResult(undefined);
      try {
        const response = await checkinService.validate(eventId, value);
        setResult(response);
        setCode("");
        reloadStats();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "No se pudo verificar la entrada.",
        );
      } finally {
        setBusy(false);
        processing.current = false;
      }
    },
    [eventId, reloadStats],
  );
  useEffect(() => {
    if (!camera || !video.current) return;
    let controls: IScannerControls | undefined;
    let active = true;
    setCameraError("");
    import("@zxing/browser")
      .then(async ({ BrowserQRCodeReader }) => {
        if (!active || !video.current) return;
        const reader = new BrowserQRCodeReader();
        const started = await reader.decodeFromVideoDevice(
          undefined,
          video.current!,
          (result) => {
            if (result && active) {
              active = false;
              setCamera(false);
              void validate(result.getText());
            }
          },
        );
        controls = started;
        if (!active) started.stop();
      })
      .catch(() => {
        if (active) {
          setCameraError(
            "No pudimos abrir la cámara. Permití el acceso en tu navegador o usá el código manual.",
          );
          setCamera(false);
        }
      });
    return () => {
      active = false;
      controls?.stop();
    };
  }, [camera, validate]);
  function submit(e: FormEvent) {
    e.preventDefault();
    void validate(code);
  }
  const labels = {
    permitido: {
      title: "¡Adelante, a vivirlo!",
      text: "Entrada válida. El ingreso quedó registrado.",
    },
    invalido: {
      title: "Código no válido",
      text: "No encontramos una entrada con este código.",
    },
    otro_evento: {
      title: "Esta entrada es para otro evento",
      text: "Revisá el evento seleccionado antes de continuar.",
    },
    ya_utilizada: {
      title: "Esta entrada ya fue utilizada",
      text: "El código es de un solo uso. El ingreso ya fue registrado.",
    },
  };
  const selected = events.data?.find((e) => e.id === eventId);
  return (
    <Page className="checkin-page">
      <PageTitle
        eyebrow="CADA GRAN MOMENTO EMPIEZA EN LA PUERTA"
        title="Control de acceso"
        description="Una lectura. Una entrada. Que empiece el encuentro."
        action={
          <span className="door-label">
            <ShieldCheck size={18} />
            Modo portería
          </span>
        }
      />
      {events.loading ? (
        <Loading />
      ) : events.error ? (
        <ErrorState message={events.error} retry={events.reload} />
      ) : !events.data?.length ? (
        <Empty
          title="No hay eventos publicados"
          description="Cuando haya un evento publicado, podrás controlar su acceso desde aquí."
        />
      ) : (
        <>
          <div className="checkin-event-selector">
            <DoorOpen size={25} />
            <Field label="Evento que estás recibiendo">
              <select
                value={eventId}
                onChange={(e) => {
                  setEventId(e.target.value);
                  setResult(undefined);
                  setCamera(false);
                  setError("");
                }}
              >
                {events.data.map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.title} · {e.city}
                  </option>
                ))}
              </select>
            </Field>
            {selected && (
              <span className="muted">
                {dateLabel(selected.date, true)} · {timeLabel(selected.date)}
              </span>
            )}
          </div>
          <div className="checkin-grid">
            <section className="panel scan-panel">
              <div className="panel-heading">
                <h2>
                  <ScanLine size={23} />
                  Verificá una entrada
                </h2>
                <span className="badge">QR DE UN SOLO USO</span>
              </div>
              <div className={"camera-preview " + (camera ? "is-active" : "")}>
                {camera ? (
                  <>
                    <video ref={video} muted playsInline />
                    <div className="scan-frame" />
                    <span className="scan-caption">
                      Ubicá el QR dentro del recuadro
                    </span>
                  </>
                ) : (
                  <>
                    <div className="camera-icon">
                      <ScanLine size={65} strokeWidth={1} />
                    </div>
                    <h3>El acceso empieza acá</h3>
                    <p>Activá la cámara y acercá el QR.</p>
                  </>
                )}
              </div>
              <Button
                variant={camera ? "outline" : "dark"}
                className="w-full mt-4"
                disabled={busy}
                onClick={() => setCamera(!camera)}
              >
                {camera ? <CameraOff size={18} /> : <Camera size={18} />}{" "}
                {camera ? "Detener cámara" : "Activar cámara"}
              </Button>
              {cameraError && (
                <div className="notice warning mt-4">{cameraError}</div>
              )}
              <div className="divider-label">
                <span />o ingresá el código
                <span />
              </div>
              <form onSubmit={submit}>
                <Field label="Código de la entrada">
                  <input
                    required
                    maxLength={100}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Pegá el código completo del QR"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </Field>
                <Button
                  loading={busy}
                  variant="lime"
                  className="w-full mt-4"
                  disabled={!code.trim()}
                >
                  Validar entrada
                  <Check size={18} />
                </Button>
              </form>
              {error && (
                <div className="notice error mt-4" role="alert">
                  {error}
                </div>
              )}
              <div aria-live="polite">
                {result && (
                  <div
                    className={
                      "checkin-result " +
                      (result.allowed ? "allowed" : "denied")
                    }
                  >
                    <div className="checkin-result-icon">
                      {result.allowed ? <Check size={32} /> : <X size={32} />}
                    </div>
                    <h2>{labels[result.reason].title}</h2>
                    <p>{labels[result.reason].text}</p>
                    {result.ticket && (
                      <strong>
                        {result.ticket.eventTitle} · {result.ticket.sectorName}
                      </strong>
                    )}
                    {result.firstEntryAt && (
                      <span className="first-entry">
                        <Clock3 size={15} />
                        Primer ingreso: {dateLabel(
                          result.firstEntryAt,
                          true,
                        )} · {timeLabel(result.firstEntryAt)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </section>
            <aside>
              <div className="checkin-count">
                <span>YA ESTÁN VIVIÉNDOLO</span>
                <strong>{stats.data?.count ?? "—"}</strong>
                <p>ingresos registrados</p>
                <button
                  aria-label="Actualizar ingresos"
                  className="icon-btn"
                  onClick={stats.reload}
                >
                  <RefreshCw size={19} />
                </button>
              </div>
              <div className="panel mt-5">
                <div className="panel-heading">
                  <h3>Últimos ingresos</h3>
                  <span className="live-dot" />
                </div>
                {stats.loading ? (
                  <Loading label="Actualizando ingresos…" />
                ) : stats.error ? (
                  <ErrorState message={stats.error} retry={stats.reload} />
                ) : !stats.data?.entries.length ? (
                  <p className="muted py-5">
                    La primera historia está por entrar. Los ingresos aparecerán
                    acá.
                  </p>
                ) : (
                  <div className="entry-list">
                    {stats.data.entries.map((entry) => (
                      <div className="entry-row" key={entry.id}>
                        <span className="entry-check">
                          <Check size={17} />
                        </span>
                        <div>
                          <strong>
                            {entry.code
                              ? entry.code.slice(0, 15) + "…"
                              : "Entrada " + entry.ticketId.slice(0, 8)}
                          </strong>
                          <small>Ingreso confirmado</small>
                        </div>
                        <time>{timeLabel(entry.enteredAt)}</time>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </Page>
  );
}
