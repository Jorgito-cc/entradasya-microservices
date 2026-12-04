# Imagen base
FROM node:24-bookworm-slim

# Preparar la aplicación
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build && npm prune --omit=dev

# Configuración de ejecución
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8001
EXPOSE 8001
USER node
CMD ["node", "dist/main.js"]
