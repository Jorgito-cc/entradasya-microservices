import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from "lucide-react";
import { authService } from "../composition";
import { useSession } from "./session";
import { Button, Field, Page } from "../../../shared/presentation/ui";
export function AuthPage({ register = false }: { register?: boolean }) {
  const { establish, expired } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const returnTo = (location.state as { from?: string } | null)?.from;
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const session = register
        ? await authService.register(name, email, password)
        : await authService.login(email, password);
      establish(session);
      navigate(
        returnTo ||
          (session.user.role === "organizador"
            ? "/organizador"
            : session.user.role === "portero"
              ? "/puerta"
              : "/"),
        { replace: true },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos ingresar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page className="auth-page">
      <div className="auth-story">
        <span className="tag-dark">
          <Sparkles size={15} /> SALÍ DE LA RUTINA
        </span>
        <h1>
          Tu próximo
          <br />
          «tenías que
          <br />
          <em>estar ahí».</em>
        </h1>
        <p>
          Descubrí eventos. Elegí tu lugar.
          <br />
          Viví algo que valga la pena contar.
        </p>
        <div className="auth-photo">
          <img
            src="/images/concierto.jpg"
            alt="Público disfrutando un concierto"
          />
          <span>Más encuentros. Más historias.</span>
        </div>
      </div>
      <div className="auth-form-wrap">
        <p className="eyebrow">
          {register ? "SUMATE AL PLAN" : "QUÉ BUENO VERTE"}
        </p>
        <h2>{register ? "Creá tu cuenta" : "Volvé a vivirlo"}</h2>
        <p className="muted mt-3">
          {register
            ? "Tus entradas y tus próximos momentos, en un lugar."
            : "Ingresá para tener tus entradas siempre a mano."}
        </p>
        {expired && (
          <div className="notice warning mt-6">
            Tu sesión venció. Ingresá de nuevo para continuar.
          </div>
        )}
        <form onSubmit={submit} className="auth-form">
          {register && (
            <Field label="Nombre completo">
              <input
                required
                autoComplete="name"
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="¿Cómo te llamás?"
              />
            </Field>
          )}
          <Field label="Correo electrónico">
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vos@correo.com"
            />
          </Field>
          <Field
            label="Contraseña"
            hint={register ? "Usá al menos 8 caracteres." : undefined}
          >
            <div className="password-input">
              <input
                type={visible ? "text" : "password"}
                required
                minLength={register ? 8 : 1}
                autoComplete={register ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={register ? "Creá una contraseña" : "Tu contraseña"}
              />
              <button
                type="button"
                aria-label={
                  visible ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <Button loading={busy} className="w-full">
            {register ? "Crear cuenta" : "Ingresar"}
            <ArrowRight size={18} />
          </Button>
        </form>
        <p className="auth-switch">
          {register ? "¿Ya tenés cuenta?" : "¿Primera vez por acá?"}{" "}
          <Link
            to={register ? "/login" : "/registro"}
            state={returnTo ? { from: returnTo } : undefined}
          >
            {register ? "Ingresá" : "Creá tu cuenta"}
          </Link>
        </p>
        <div className="auth-security">
          <ShieldCheck size={17} /> Tus entradas quedan guardadas en tu cuenta.
        </div>
      </div>
    </Page>
  );
}
