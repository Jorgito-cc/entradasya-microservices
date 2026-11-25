import type { ButtonHTMLAttributes, ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  LoaderCircle,
  RefreshCw,
  Ticket,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
export function Button({
  children,
  className = "",
  variant = "dark",
  loading = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "dark" | "lime" | "outline" | "ghost";
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      className={"btn btn-" + variant + " " + className}
      disabled={loading || props.disabled}
    >
      {loading ? <LoaderCircle size={18} className="spin" /> : null}
      {children}
    </button>
  );
}
export function Page({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={"page " + className}
    >
      {children}
    </motion.main>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted mt-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Loading({
  label = "Preparando tus próximos planes…",
}: {
  label?: string;
}) {
  return (
    <div role="status" className="loading-state">
      <LoaderCircle className="spin" size={27} />
      <p>{label}</p>
    </div>
  );
}
export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="notice error" role="alert">
      <AlertCircle size={22} />
      <div>
        <strong>No pudimos completar esto</strong>
        <p>{message}</p>
        {retry && (
          <button className="text-link mt-3" onClick={retry}>
            <RefreshCw size={15} />
            Volver a intentar
          </button>
        )}
      </div>
    </div>
  );
}
export function Empty({
  title = "Todavía no hay nada por aquí",
  description,
  action,
}: {
  title?: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Ticket size={30} />
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Badge({ value }: { value: string }) {
  return (
    <span className={"badge badge-" + value}>
      {(
        {
          pagada: "Pagada",
          pendiente: "Pendiente",
          rechazada: "Rechazada",
          cancelada: "Cancelada",
          publicado: "Publicado",
          borrador: "Borrador",
          cancelado: "Cancelado",
        } as Record<string, string>
      )[value] || value}
    </span>
  );
}
export function BackLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className="back-link">
      <ArrowRight className="rotate-180" size={16} />
      {children}
    </Link>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
