# Validación local — 23/11/2026

## Resultado

- Las siete APIs y Vite iniciados con chequeos de salud correctos.
- Builds de React/TypeScript, Node/TypeScript, .NET y Go aprobados.
- Tests de auth y notifications aprobados.
- Events:5 tests y tickets:3 tests aprobados, con PostgreSQL real y esquemas de prueba aislados.
- Go: tests con detector de carreras y `go vet` aprobados. Los casos de integración comprueban32 solicitudes simultáneas para pago único e ingreso único.
- `python3 scripts/test-flow.py`: **41 comprobaciones aprobadas**.
- `cd client && npm run test:e2e`: **8 tests aprobados**, en59,7 segundos.
- Prueba adicional de capacidad del coordinador:24 compras con claves distintas y24 workers terminaron pagadas, con24 entradas únicas y disponibilidad16/40.

## Flujos verificados

Registro y JWT; roles y propiedad; cartelera con búsqueda/filtros; compra múltiple; pago simulado; disponibilidad y agotado; idempotencia concurrente; PDF real por entrada; QR auténtico; correo recibido en Mailpit; ventas; borrador/edición/publicación/cancelación; ingreso manual y automático; rechazo de otro evento, código inválido y duplicado con hora original.

Se apagaron por separado events, payments, tickets y notifications. Las compras se recuperaron con el mismo identificador sin doble reserva, doble pago ni doble emisión. La caída del correo no invalidó el pago. También se probó una orden sin datos del evento, sesión inválida y un fallo de red.

## Interfaz

Navegador Chromium, vistas390/768/1440px, sin desbordamiento horizontal. Se revisaron capturas de cartelera, compra móvil, entradas, QR ampliado, organizador, ventas y portería. Corregidos el icono de ampliación sobredimensionado, el enlace de accesibilidad visible con ratón y las fechas inválidas en compras incompletas.

La cámara automática se comprobó con un stream de video sintético que contiene el QR auténtico generado por la interfaz. No se utilizó la webcam física. Su uso real requiere permiso en el navegador y un QR bien enfocado; siempre queda disponible el ingreso manual. Los QR de los PDF también se decodificaron y coincidieron con sus códigos.

## Evidencia y repetición

Los informes, capturas y PDF de prueba están en `.local/`, excluida de Git. Cada servicio tiene tests propios y README. Las pruebas crean sus propios usuarios/eventos y cancelan esos eventos al terminar; pueden dejar historial de pruebas visible para el organizador.

```bash
python3 scripts/check.py
python3 scripts/test-flow.py
cd client && npm run test:e2e
```

El entorno sigue siendo local. No se configuraron runner remoto, Nginx ni despliegue público, según el alcance acordado.
