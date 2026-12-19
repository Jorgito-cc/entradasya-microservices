import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const services = {
    auth: env.AUTH_URL,
    events: env.EVENTS_URL,
    orders: env.ORDERS_URL,
    tickets: env.TICKETS_URL,
    checkin: env.CHECKIN_URL,
  };
  for (const [service, url] of Object.entries(services)) {
    if (!url)
      throw new Error(
        "Falta configurar " +
          service.toUpperCase() +
          "_URL en .env. Consultá .env.example.",
      );
  }
  const proxy = Object.fromEntries(
    Object.entries(services).map(([service, target]) => [
      "/api/" + service,
      { target, changeOrigin: true },
    ]),
  );
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: env.DEV_HOST,
      port: Number(env.DEV_PORT),
      strictPort: true,
      proxy,
    },
    preview: { proxy },
    build: { chunkSizeWarningLimit: 700 },
  };
});
