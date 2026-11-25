# Auth · Node.js + TypeScript

Arquitectura hexagonal: `domain` define usuarios y errores; `application` contiene casos de uso y puertos; `infrastructure` implementa PostgreSQL, bcrypt, JWT y HTTP. Las dependencias apuntan al dominio.

Copiar `.env.example` a `.env`, configurar la base propia y los secretos compartidos. `npm ci`, `npm run build`, `npm start` (o `npm run dev`). Migración y semillas idempotentes al iniciar. El registro público crea solo clientes. JWT HS256 valida issuer y audience. Passwords bcrypt con costo 12. Límite de intentos de autenticación.

`GET /health` prueba PostgreSQL. Contrato común en `../../docs/api-contract.md`. Cuentas de demostración locales: cliente@entradasya.test / Cliente123!, organizador@entradasya.test / Organizador123!, portero@entradasya.test / Portero123!.

La configuración del entorno es explícita y se valida al iniciar: HOST, PORT, HTTP_TIMEOUT_SECONDS y los valores usados por cada adaptador no tienen valores implícitos. Los timeouts de HTTP, PostgreSQL y SMTP derivan de HTTP_TIMEOUT_SECONDS; notifications usa SMTP_FROM para el remitente.
