# Notifications · Node.js + TypeScript

Servicio interno sin base de datos. Arquitectura hexagonal: dominio de confirmaciones, caso de uso independiente y puerto Mailer; adaptadores HTTP Express y SMTP Nodemailer. Deduplicación local acotada por orderId; orders conserva el estado duradero notificationSent.

Copiar `.env.example` a `.env`, completar SERVICE_KEY compartido. Mailpit local recibe en 127.0.0.1:1025; bandeja http://127.0.0.1:8025. `npm ci`, `npm run build`, `npm start` o `npm run dev`.

`GET /health` abre la conexión SMTP y verifica su disponibilidad. Enlaces solo hacia WEB_URL. HTML escapa contenido de usuario y correo alternativo en texto plano. Timeouts de transporte. Contrato en `../../docs/api-contract.md`.

La configuración del entorno es explícita y se valida al iniciar: HOST, PORT, HTTP_TIMEOUT_SECONDS y los valores usados por cada adaptador no tienen valores implícitos. Los timeouts de HTTP, PostgreSQL y SMTP derivan de HTTP_TIMEOUT_SECONDS; notifications usa SMTP_FROM para el remitente.
