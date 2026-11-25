import { Component, Suspense, lazy } from "react";
import type { ErrorInfo, ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { MotionConfig } from "motion/react";
import type { Role } from "../features/auth/domain/auth";
import {
  SessionProvider,
  useSession,
} from "../features/auth/presentation/session";
import { Layout } from "../shared/presentation/Layout";
import { Empty, Loading, Page } from "../shared/presentation/ui";
import { HomePage } from "../features/events/presentation/HomePage";
const AuthPage = lazy(() =>
  import("../features/auth/presentation/AuthPage").then((m) => ({
    default: m.AuthPage,
  })),
);
const EventPage = lazy(() =>
  import("../features/events/presentation/EventPage").then((m) => ({
    default: m.EventPage,
  })),
);
const CheckoutPage = lazy(() =>
  import("../features/orders/presentation/CheckoutPage").then((m) => ({
    default: m.CheckoutPage,
  })),
);
const OrdersPage = lazy(() =>
  import("../features/orders/presentation/OrdersPage").then((m) => ({
    default: m.OrdersPage,
  })),
);
const OrderDetailPage = lazy(() =>
  import("../features/orders/presentation/OrderDetailPage").then((m) => ({
    default: m.OrderDetailPage,
  })),
);
const TicketsPage = lazy(() =>
  import("../features/tickets/presentation/TicketsPage").then((m) => ({
    default: m.TicketsPage,
  })),
);
const OrganizerPage = lazy(() =>
  import("../features/events/presentation/OrganizerPage").then((m) => ({
    default: m.OrganizerPage,
  })),
);
const EventEditorPage = lazy(() =>
  import("../features/events/presentation/EventEditorPage").then((m) => ({
    default: m.EventEditorPage,
  })),
);
const SalesPage = lazy(() =>
  import("../features/orders/presentation/SalesPage").then((m) => ({
    default: m.SalesPage,
  })),
);
const CheckinPage = lazy(() =>
  import("../features/checkin/presentation/CheckinPage").then((m) => ({
    default: m.CheckinPage,
  })),
);
function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useSession();
  const location = useLocation();
  if (!ready)
    return (
      <Page>
        <Loading label="Recuperando tu sesión…" />
      </Page>
    );
  if (!user)
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname + location.search }}
        replace
      />
    );
  if (user.role !== role)
    return (
      <Page>
        <Empty
          title="Este espacio tiene otro rol"
          description="Ingresá con una cuenta que tenga permiso para acceder a esta sección."
          action={
            <a href="/" className="btn btn-dark">
              Volver a explorar
            </a>
          }
        />
      </Page>
    );
  return children;
}
class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }
  render() {
    return this.state.failed ? (
      <main className="page">
        <Empty
          title="Algo se salió del plan"
          description="Recargá la página para intentarlo de nuevo."
          action={
            <button
              className="btn btn-dark"
              onClick={() => window.location.reload()}
            >
              Volver a intentar
            </button>
          }
        />
      </main>
    ) : (
      this.props.children
    );
  }
}
export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <SessionProvider>
            <Suspense
              fallback={
                <Page>
                  <Loading />
                </Page>
              }
            >
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/eventos/:id" element={<EventPage />} />
                  <Route path="/login" element={<AuthPage />} />
                  <Route path="/registro" element={<AuthPage register />} />
                  <Route
                    path="/compra/:eventId"
                    element={
                      <Guard role="cliente">
                        <CheckoutPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/compras"
                    element={
                      <Guard role="cliente">
                        <OrdersPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/compras/:id"
                    element={
                      <Guard role="cliente">
                        <OrderDetailPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/entradas"
                    element={
                      <Guard role="cliente">
                        <TicketsPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/organizador"
                    element={
                      <Guard role="organizador">
                        <OrganizerPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/organizador/nuevo"
                    element={
                      <Guard role="organizador">
                        <EventEditorPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/organizador/eventos/:id/editar"
                    element={
                      <Guard role="organizador">
                        <EventEditorPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/organizador/eventos/:id/ventas"
                    element={
                      <Guard role="organizador">
                        <SalesPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="/puerta"
                    element={
                      <Guard role="portero">
                        <CheckinPage />
                      </Guard>
                    }
                  />
                  <Route
                    path="*"
                    element={
                      <Page>
                        <Empty
                          title="Este plan no está por acá"
                          description="La página que buscás no existe. Encontrá otro momento en la cartelera."
                          action={
                            <a href="/" className="btn btn-dark">
                              Explorar eventos
                            </a>
                          }
                        />
                      </Page>
                    }
                  />
                </Route>
              </Routes>
            </Suspense>
          </SessionProvider>
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
