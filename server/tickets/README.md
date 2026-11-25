# Tickets · FastAPI

Microservicio independiente de emisión de entradas. Genera un PDF y un QR real por entrada. Solo `orders` debe solicitar emisiones después de aprobar el pago.

## Ejecutar en local

Desde esta carpeta, con PostgreSQL disponible y `.env` configurado a partir de `.env.example`:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8005
```

Documentación: http://127.0.0.1:8005/docs. `/health` verifica PostgreSQL. `TICKETS_DIR` define el directorio privado de PDF: no se expone como carpeta estática pública. Descargas por `/api/tickets/{id}/pdf` requieren JWT del propietario.

## Arquitectura

- `app/domain`: entidad `Ticket` y errores de negocio.
- `app/application`: casos de uso y puertos `TicketRepository`/`TicketDocument`.
- `app/infrastructure/adapters`: HTTP, autenticación, PostgreSQL y PDF/QR.
- `app/main.py`: composición, pool y migración idempotente al iniciar.

Las rutas internas requieren `X-Service-Key` con comparación en tiempo constante. El JWT HS256 valida emisor, audiencia y expiración. El código opaco se genera aleatoriamente, es único en PostgreSQL y el QR codifica exactamente ese código.

## Emisión y recuperación

Un bloqueo transaccional por pedido, la clave primaria de lote y la unicidad `(order_id, ordinal)` impiden duplicados incluso con solicitudes concurrentes. Un reintento con diferente payload devuelve 409.

La emisión persiste primero en una única transacción. Los archivos se escriben con nombre temporal único y reemplazo atómico. Si falla el disco o falta un PDF, repetir la emisión o descargar la entrada regenera el archivo con el mismo ID y QR. No se emiten entradas nuevas. `/internal/tickets/validate?code=...` devuelve una entrada existente para que `checkin` haga cumplir el único ingreso en su propia base.

El PDF usa la paleta aprobada lima, tinta y papel; incluye evento, fecha de Bolivia, lugar, sector, QR y referencia del pedido.

## Pruebas

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
```

Usan esquemas PostgreSQL temporales y carpetas PDF temporales. Cubren emisión concurrente, idempotencia, recuperación de PDF ausente o tras fallo de disco, códigos inválidos, conflicto de datos y acceso ajeno. La prueba HTTP extrae la imagen QR del PDF y la decodifica con ZXing para comprobar que coincide exactamente con el código emitido.
