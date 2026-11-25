# Events · FastAPI

Microservicio independiente de catálogo, edición de eventos y reservas de cupos. No consulta bases de datos ajenas.

## Ejecutar en local

Desde esta carpeta, con PostgreSQL disponible y `.env` configurado a partir de `.env.example`:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8002
```

Documentación interactiva: http://127.0.0.1:8002/docs. Salud con comprobación PostgreSQL: `/health`.
El arranque crea tablas e índices si faltan y siembra seis eventos de 2027 una sola vez. No sobrescribe las ediciones realizadas.

## Arquitectura

- `app/domain`: entidades `Event`/`Sector`, invariantes y errores de negocio, sin FastAPI ni SQL.
- `app/application`: casos de uso y puerto `EventRepository`.
- `app/infrastructure/adapters`: adaptadores HTTP, JWT/clave interna y repositorio PostgreSQL.
- `app/main.py`: composición de dependencias, pool, ciclo de vida y errores HTTP.

El JWT HS256 requiere emisor, audiencia, expiración, rol y UUID de usuario. La edición exige rol organizador y propiedad del evento. Las rutas internas exigen `X-Service-Key`; la comparación se realiza en tiempo constante. El proxy web solo expone `/api`, nunca `/internal`.

## Integridad de reservas

Cada pedido toma un bloqueo transaccional por `orderId`, y cada reserva o edición bloquea la fila del evento. La resta de cupos incluye la condición `available >= quantity`; PostgreSQL agrega restricciones sobre disponibilidad y capacidades. Una reserva repetida devuelve su misma instantánea y precio. Un pedido con distinto cuerpo devuelve 409. Una reserva liberada no puede reservarse nuevamente con el mismo ID. Liberar después de cancelar funciona y libera una sola vez.

Al editar sectores se conserva `capacity - available`; no se admiten capacidades inferiores a lo ocupado, IDs de otro evento ni eliminación de sectores con historial. No se eliminan ventas ni reservas para ajustar cupos.

## Pruebas

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
```

Usan la conexión de `.env`, crean un esquema aleatorio por prueba y lo eliminan al finalizar. No modifican tablas de la aplicación. Cubren pedidos concurrentes sin sobreventa, reintentos concurrentes, liberación tras cancelación, conflicto de payload, edición de capacidad con reservas y permisos HTTP/JWT.
