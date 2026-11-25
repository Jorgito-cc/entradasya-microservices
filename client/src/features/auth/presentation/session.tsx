import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { User, Session } from "../domain/auth";
import { authService } from "../composition";
import { tokenStore, ApiError } from "../../../shared/infrastructure/http";
interface SessionContext {
  user: User | null;
  ready: boolean;
  expired: boolean;
  establish: (session: Session) => void;
  logout: () => void;
}
const Context = createContext<SessionContext | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    authService
      .me()
      .then(setUser)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          tokenStore.clear();
          setExpired(true);
        }
      })
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    const handler = () => {
      setUser(null);
      setExpired(true);
    };
    window.addEventListener("session-expired", handler);
    return () => window.removeEventListener("session-expired", handler);
  }, []);
  return (
    <Context.Provider
      value={{
        user,
        ready,
        expired,
        establish: (session) => {
          tokenStore.set(session.token);
          setUser(session.user);
          setExpired(false);
        },
        logout: () => {
          tokenStore.clear();
          setUser(null);
          setExpired(false);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error("SessionProvider requerido");
  return context;
}
