# Imagen base
FROM node:24-bookworm-slim

# Preparar la aplicación
RUN install -d -o node -g node /app
WORKDIR /app
USER node
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts ./
COPY public/ ./public/
COPY src/ ./src/
# Vite valida las rutas del proxy al cargar su configuración durante el build.
RUN AUTH_URL=http://entradasya-auth:8001 \
    EVENTS_URL=http://entradasya-events:8002 \
    ORDERS_URL=http://entradasya-orders:8003 \
    TICKETS_URL=http://entradasya-tickets:8005 \
    CHECKIN_URL=http://entradasya-checkin:8007 npm run build

# Configuración de ejecución
ENV DEV_HOST=0.0.0.0 DEV_PORT=5173
EXPOSE 5173
CMD ["node", "node_modules/vite/bin/vite.js", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
