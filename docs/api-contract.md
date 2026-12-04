# EntradasYa v1 — contrato local

Frontend React+TS organizado por funcionalidades y backend en 7 carpetas con arquitectura hexagonal. Los servicios se comunican por HTTP/JSON y cada uno accede solo a su propia base. El arranque en [Docker local](DOCKER-LOCAL.md) mantiene el mismo contrato y el proxy de Vite.

## Configuración común
Puertos: auth8001, events8002, orders8003, payments8004, tickets8005, notifications8006, checkin8007. Web5173. Bind127.0.0.1.
Cada servicio .env: PORT, HOST, DATABASE_URL (URI postgres, excepto notifications), JWT_SECRET, JWT_ISSUER=entradasya, JWT_AUDIENCE=entradasya, SERVICE_KEY. Root genera credenciales, no reescribir .env real. Agentes sí crear .env.example sin secretos reales.
JWT HS256: sub UUID, role cliente|organizador|portero, name, email, iss, aud, exp. Headers Authorization: Bearer ...; interno X-Service-Key. Todos validan JWT localmente. Registro público solo cliente. Error JSON {message,code?}; listas {items:[]}. UUIDs strings, fechas ISO UTC, moneda Bs (BOB), importes decimales.
GET /health en cada servicio con verificación BD o SMTP; logs fecha/nivel/mensaje.

## Auth Node8001
POST /api/auth/register {name,email,password} ->201 {token,user:{id,name,email,role}}
POST /api/auth/login {email,password} ->200 mismo formato
GET /api/auth/me -> user con JWT
Seed idempotente: cliente@entradasya.test / Cliente123!, organizador@entradasya.test / Organizador123!, portero@entradasya.test / Portero123!. IDs fijos cliente11111111-1111-4111-8111-111111111111, organizador22222222-2222-4222-8222-222222222222, portero33333333-3333-4333-8333-333333333333.

## Events FastAPI8002
Event {id,title,description,date,venue,city,category,imageUrl,status,organizerId,sectors:[{id,name,price,capacity,available}]}. status borrador|publicado|cancelado. category Conciertos|Deportes|Ferias|Charlas.
GET /api/events?search=&category=&city= ->{items:[publicados]}; GET /api/events/{id} público para publicado; borrador/cancelado solo propietario.
GET /api/events/mine JWT organizador ->{items:[propios]}
POST /api/events JWT organizador {title,description,date,venue,city,category,imageUrl,status,sectors:[{name,price,capacity}]} ->201 Event
PUT /api/events/{id} solo propietario mismo body (sector id opcional, no destruir ventas)
PATCH /api/events/{id}/status {status} solo propietario. No admitir nuevas compras de cancelado/pasado.
Internos X-Service-Key:
POST /internal/reservations {orderId,eventId,sectorId,quantity} ->{event:Event,sector:Sector,quantity,total}. Reserva atómica por sector, idempotente por orderId, cantidad1..6, sin sobreventa; 409 agotado.
POST /internal/reservations/{orderId}/release -> idempotente, libera solo una vez. Debe funcionar si se cancela evento después de reservar.
GET /internal/events/{id} ->Event incluso cancelado (verificación propietario orders).
Seed 6 eventos futuros con organizador fijo, imágenes locales /images/concierto.jpg, /images/deportes.jpg, /images/feria.jpg, /images/charla.jpg. Noche Andina destacado uuid aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa. General uuid aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1; VIP termina a2. Dates año2027 para que no expiren. Sembrado idempotente sin pisar ediciones.

## Orders .NET10 8003
Order {id,userId,eventId,eventTitle,eventDate,venue,city,imageUrl,sectorId,sectorName,quantity,total,status,createdAt,notificationSent,tickets:[Ticket]}. status pendiente|pagada|rechazada|cancelada.
POST /api/orders JWT cliente, header Idempotency-Key obligatorio UUID, body {eventId,sectorId,quantity,cardLast4} ->201 Order (rechazada también devuelve Order). Solo últimos4 dígitos, nunca tarjeta completa.
Orquesta reserva events -> pago payments -> tickets -> notifications. Pago rechazado libera reserva antes de estado rechazada. notifications caído no invalida pagada. Idempotente por usuario+clave y payload, concurrencia segura. Errores recuperación sin doble cobro ni doble cupo. Si emisión falla persistir pagada y permitir retry endpoint para recuperar.
GET /api/orders JWT cliente ->{items:[propios]}; GET /api/orders/{id} propietario ->Order con tickets desde tickets interno.
POST /api/orders/{id}/retry propietario ->Order (idempotente, recupera pendiente o pagada sin tickets/correo).
GET /api/orders/sales?eventId= JWT organizador ->{sold,revenue,sectors:[{sectorId,sectorName,sold,revenue}],orders:[...]} validar propiedad con events interno, solo pagadas.

## Payments Go8004 solo interno
POST /internal/payments X-Service-Key {orderId,amount,cardLast4} ->{id,orderId,status:aprobado|rechazado,amount,createdAt}. Termina0000 rechaza. Una transacción por orderId, idempotente incluso concurrente. Repetición con distinto importe ->409.

## Tickets FastAPI8005
Ticket {id,orderId,userId,eventId,eventTitle,eventDate,venue,city,sectorName,code,createdAt}. code UUID opaco o EY-UUID, QR codifica exactamente code.
POST /internal/tickets X-Service-Key {orderId,userId,eventId,eventTitle,eventDate,venue,city,sectorName,quantity} ->{items:[Ticket]}. Idempotente por orderId, un PDF/QR real por ticket en TICKETS_DIR, no emitir duplicado con concurrencia.
GET /internal/tickets?orderId= ->{items:[Ticket]}
GET /internal/tickets/validate?code= ->{valid:bool,ticket:Ticket|null}. Emitida implica orden pagada, no emitir públicamente.
GET /api/tickets JWT cliente ->{items:[propios]}
GET /api/tickets/{id} ->Ticket propietario
GET /api/tickets/{id}/pdf propietario ->application/pdf

## Notifications Node8006 solo interno sin BD
POST /internal/notifications/confirmation X-Service-Key {orderId,email,name,eventTitle,quantity,total,ticketsUrl} ->{sent:true}. SMTP_HOST, SMTP_PORT, SMTP_USER/PASS opcionales, SMTP_SECURE=false, WEB_URL; transporte timeout. Email HTML español con enlace a compra y entradas; adjuntos opcionales, PDF descarga web.

## Checkin Go8007
POST /api/checkin JWT portero {eventId,code} ->200 {allowed:bool,reason:permitido|invalido|otro_evento|ya_utilizada,firstEntryAt?:ISO,entry?:{id,ticketId,eventId,porterId,enteredAt},ticket?:Ticket}. Unicidad ticketId en DB, insertar atómico. tickets caído ->503 (jamás allowed). Interno tickets lookup con X-Service-Key, timeout.
GET /api/checkin/stats?eventId= JWT portero|organizador ->{count,entries:[{id,ticketId,eventId,porterId,enteredAt,eventTitle?,code?}]} últimas50; portero puede operar publicados (no hay asignación definida en PDF).

## UI
Paleta aprobada lima #d9f66f, tinta #171c19, papel #f5f6f1. Prototipos en /home/jorge/Documents/Codex/2026-11-22/pod/outputs. Front feature folders domain/application/infrastructure/presentation. Routes /, /eventos/:id, /login, /registro, /compra/:eventId, /compras, /compras/:id, /entradas, /organizador, /organizador/nuevo, /organizador/eventos/:id/editar, /organizador/eventos/:id/ventas, /puerta.
No datos de negocio ficticios en frontend: consumir API. Formulario compra comunica simulación, 0000 rechazo. Camara QR real con alternativa manual. Error, loading, empty, responsive y reduced-motion. Vite proxy /api/auth→8001 /api/events→8002 /api/orders→8003 /api/tickets→8005 /api/checkin→8007. No proxy de payments/notifications/internal.
