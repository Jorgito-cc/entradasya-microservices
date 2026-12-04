# Imagen base de compilación
FROM golang:1.27-bookworm AS build

# Preparar la aplicación
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ ./cmd/
COPY internal/ ./internal/
RUN CGO_ENABLED=0 go build -o /out/server ./cmd/server

# Configuración de ejecución
FROM debian:bookworm-slim
WORKDIR /app
COPY --from=build /out/server ./server
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
ENV HOST=0.0.0.0 PORT=8007
EXPOSE 8007
USER 10001:10001
CMD ["./server"]
