# Orders — .NET 10

Coordinador de compras con arquitectura hexagonal: `Domain` contiene las órdenes; `Application` contiene los casos de uso y puertos; `Infrastructure` adapta PostgreSQL y HTTP. `Program.cs` conecta dependencias, autenticación y rutas REST.

Requisitos: SDK .NET 10, PostgreSQL y events/payments/tickets. Notifications es opcional para completar una compra. Todo funciona localmente sin Docker ni Nginx.

Desde esta carpeta:

```bash
cp .env.example .env # Solo si no existe; completar valores compartidos.
dotnet restore
dotnet build
dotnet run --no-launch-profile
```

La instalación integral genera el `.env` real con `python3 ../../scripts/setup-local.py --provision`. Nunca subirlo a Git. Variables: `DATABASE_URL` exclusiva; `HOST`/`PORT`; JWT secreto, emisor y audiencia; `SERVICE_KEY` compartida; URLs de cuatro servicios; `WEB_URL`; `HTTP_TIMEOUT_SECONDS`.

Salud: `GET http://127.0.0.1:8003/health`, comprueba conexión real a su BD. Contrato REST: `../../docs/api-contract.md`. JWT cliente para compra e historial, organizador para ventas propias.

`POST /api/orders` exige UUID en `Idempotency-Key`. Reintentar conserva la clave; cambiar contenido con la misma clave devuelve 409. Una restricción SQL evita órdenes duplicadas. Bloqueos asesores por sesión serializan cada orden sin transacciones abiertas durante llamadas HTTP. Los servicios remotos también son idempotentes.

Un pago rechazado libera cupos antes de marcar rechazada. Una respuesta incierta de payments conserva pendiente y repite el mismo orderId. Una emisión interrumpida conserva pagada y se recupera con `POST /api/orders/{id}/retry`, sin cobrar ni reservar otra vez. Una caída del correo no invalida la compra ni los PDF. Solo recibe cuatro dígitos de tarjeta simulada (0000 rechaza), nunca números completos.

Las tablas e índices se inicializan al arrancar sin borrar datos. Logs JSON en consola con fecha, nivel y mensaje. Pruebas integradas en `../../scripts/`.
