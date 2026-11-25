# Payments · Go

Hexagonal: dominio y caso de uso no conocen HTTP ni PostgreSQL; el puerto Repository se implementa con pgx. Dinero persistido en centavos y UNIQUE(order_id) garantizan una sola transacción incluso bajo concurrencia. Mismos datos repiten el resultado; datos diferentes producen 409.

Servicio simulado: últimos cuatro dígitos `0000` rechazan el pago, otros aprueban. Importes cero permiten sectores gratuitos. Nunca recibe ni guarda tarjetas completas. Solo acepta X-Service-Key.

Copiar `.env.example` a `.env`, configurar base propia y clave. `go mod download`, `go run ./cmd/server`; compilación `go build -o bin/payments ./cmd/server`; tests `go test ./...`. Migración idempotente en startup. `GET /health` verifica PostgreSQL. Contrato en `../../docs/api-contract.md`.

HOST, PORT, DATABASE_URL, SERVICE_KEY y HTTP_TIMEOUT_SECONDS son obligatorios y se validan al inicio. Los timeouts de servidor, PostgreSQL y HTTP saliente derivan de HTTP_TIMEOUT_SECONDS. Checkin requiere también JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE y TICKETS_URL. No hay valores de entorno implícitos.
