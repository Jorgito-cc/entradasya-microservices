import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronDown,
  DoorOpen,
  LogOut,
  Menu,
  Ticket,
  X,
} from "lucide-react";
import { useSession } from "../../features/auth/presentation/session";
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="EntradasYa, inicio">
      <span className="brand-mark">
        <Ticket size={24} strokeWidth={2.8} />
      </span>
      Entradas<span className="brand-light">Ya</span>
      <span className="brand-dot">.</span>
    </Link>
  );
}
export function Layout() {
  const { user, logout } = useSession();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Brand />
          <nav className="desktop-nav" aria-label="Principal">
            <NavLink to="/" end>
              Explorar eventos
            </NavLink>
            {user?.role === "cliente" && (
              <>
                <NavLink to="/compras">Mis compras</NavLink>
                <NavLink to="/entradas">Mis entradas</NavLink>
              </>
            )}
            {user?.role === "organizador" && (
              <NavLink to="/organizador">Mis eventos</NavLink>
            )}
            {user?.role === "portero" && (
              <NavLink to="/puerta">Control de acceso</NavLink>
            )}
          </nav>
          <div className="header-actions">
            {user ? (
              <details className="profile-menu">
                <summary>
                  <span className="avatar">
                    {user.name
                      .split(" ")
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <span className="profile-name">
                    {user.name.split(" ")[0]}
                  </span>
                  <ChevronDown size={14} />
                </summary>
                <div className="profile-dropdown">
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                  <span className="badge mt-2">{user.role}</span>
                  <button onClick={logout}>
                    <LogOut size={16} />
                    Cerrar sesión
                  </button>
                </div>
              </details>
            ) : (
              <Link to="/login" className="btn btn-dark btn-small">
                Ingresar <ArrowUpRight size={16} />
              </Link>
            )}
            <button
              className="mobile-menu-btn"
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="mobile-nav" aria-label="Navegación móvil">
            <NavLink to="/" end>
              Explorar eventos
            </NavLink>
            {user?.role === "cliente" && (
              <>
                <NavLink to="/compras">Mis compras</NavLink>
                <NavLink to="/entradas">Mis entradas</NavLink>
              </>
            )}
            {user?.role === "organizador" && (
              <NavLink to="/organizador">Mis eventos</NavLink>
            )}
            {user?.role === "portero" && (
              <NavLink to="/puerta">Control de acceso</NavLink>
            )}
            {user && <button onClick={logout}>Cerrar sesión</button>}
          </nav>
        )}
      </header>
      <div id="contenido" tabIndex={-1}>
        <Outlet />
      </div>
      <footer className="site-footer">
        <div className="footer-top">
          <div>
            <Brand />
            <p>Los mejores momentos empiezan con un plan.</p>
          </div>
          <Link to="/" className="footer-explore">
            Encontrá el tuyo <ArrowUpRight size={22} />
          </Link>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} EntradasYa · Hecho para vivirlo.
          </span>
          <span>
            Bolivia <span className="live-dot" /> Pago de demostración
          </span>
        </div>
      </footer>
    </>
  );
}
export function OrganizerShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <p className="eyebrow">Tu espacio</p>
        <NavLink to="/organizador" end>
          <Ticket size={18} />
          Mis eventos
        </NavLink>
        <Link to="/">
          <ArrowUpRight size={18} />
          Ver cartelera
        </Link>
        <div className="sidebar-note">
          <DoorOpen size={24} />
          <strong>Hacé que suceda.</strong>
          <p>Cada gran encuentro empieza con una idea.</p>
        </div>
      </aside>
      <div className="workspace-content">{children}</div>
    </div>
  );
}
