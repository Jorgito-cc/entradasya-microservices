# Check-in · Go

Hexagonal: dominio de entradas y accesos, casos de uso con puertos Repository y Tickets, adaptadores pgx, HTTP saliente con timeout y servidor HTTP JWT. No consulta bases ajenas.

Registro atómico con UNIQUE(ticket_id): un QR permite un solo acceso. Una segunda lectura devuelve ya_utilizada y la hora original. Un fallo del servicio tickets siempre responde 503, nunca autoriza el ingreso. Registro incluye instantánea del título y código para estadísticas.

Copiar `.env.example` a `.env`, configurar base propia y secretos compartidos. `go mod download`, `go run ./cmd/server`; compilar `go build -o bin/checkin ./cmd/server`; tests `go test ./...`. Migración idempotente al iniciar. `GET /health` verifica PostgreSQL.

POST /api/checkin requiere rol portero; estadísticas admite portero y organizador. JWT HS256 con issuer, audience y expiración obligatorios. Contrato en `../../docs/api-contract.md`.

HOST, PORT, DATABASE_URL, SERVICE_KEY y HTTP_TIMEOUT_SECONDS son obligatorios y se validan al inicio. Los timeouts de servidor, PostgreSQL y HTTP saliente derivan de HTTP_TIMEOUT_SECONDS. Checkin requiere también JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE y TICKETS_URL. No hay valores de entorno implícitos.
