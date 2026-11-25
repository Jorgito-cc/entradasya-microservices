# EntradasYa - contexto completo para un nuevo chat

**Documento de continuidad del trabajo realizado con Jorge**
**Fecha de preparación: 24 de noviembre de 2026. Zona horaria: America/La_Paz.**

Este archivo reúne los requisitos, las decisiones de la conversación, la implementación real, los comandos de trabajo, las pruebas y los límites conocidos. Sirve para retomar el proyecto en otro chat sin tener que reconstruir toda la conversación. No es una transcripción literal ni contiene el código fuente completo.

> Lectura rápida: la aplicación ya fue desarrollada. Hay un frontend y siete servicios backend independientes. Se mantienen la paleta lima, React con TypeScript y arquitectura por funcionalidades en el frontend, arquitectura hexagonal por servicio y PostgreSQL local. Nginx y Docker se pospusieron por decisión de Jorge. No empezar otra implementación desde cero.

## 1. Texto listo para pegar en el chat nuevo

```text
Estoy continuando EntradasYa, un proyecto que ya desarrollamos en otro chat.
Adjunto el documento de contexto completo. Leelo antes de proponer cambios.

Mi proyecto está en /home/jorge/Proyectos/mod3:
- client: React + TypeScript + Vite + Tailwind + Motion.
- server: auth, events, orders, payments, tickets, notifications y checkin.

El frontend usa Clean Architecture por funcionalidades. Cada backend es un
microservicio independiente con arquitectura hexagonal. Las tecnologías son:
Node en auth/notifications; FastAPI en events/tickets; .NET 10 en orders;
Go en payments/checkin. PostgreSQL local tiene seis bases y usuarios separados.
Mailpit recibe los correos de prueba. Todo se trabaja en local, sin Nginx
ni Docker por ahora. Mantener la paleta lima que ya elegí.

Ya se implementaron los flujos y el 23/11/2026 pasaron 41 comprobaciones por
API y 8 recorridos de interfaz. La webcam física todavía no fue probada;
la lectura automática de QR sí se verificó con video sintético.

Primero inspeccioná el código y la documentación existentes, los .env.example
y el estado de los servicios. No asumas que siguen ejecutándose. No borres
bases, no regeneres secretos ni reemplaces .env ya existentes. No imprimas
sus valores privados en el chat. Si la ruta cambió, adaptá la raíz.

Después continuá con el cambio que te indique. Si necesitás el código fuente
y no tenés acceso a esas carpetas, decímelo; este documento no lo reemplaza.
```

## 2. Qué pidió Jorge y qué se acordó

Jorge pidió analizar el PDF de requisitos y dos videos de clase, preparar propuestas de UI/UX y flujos visuales, y después desarrollar la aplicación completa en sus carpetas. Solicitó instalar dependencias, crear los `.env`, preparar PostgreSQL local, incorporar animaciones, hacer la interfaz responsive y ejecutar pruebas reales.

Las decisiones que deben conservarse son:

- Interfaz en español y una aplicación web para cliente, organizador y portero.
- React con TypeScript, Vite, Tailwind CSS y Motion en el frontend.
- Clean Architecture organizada por funcionalidades, no una única carpeta global de capas para toda la web.
- Backend separado en carpetas de microservicios independientes. Cada servicio aplica arquitectura hexagonal; no es un único servidor dividido en carpetas decorativas.
- Python con FastAPI en events y tickets. Los otros lenguajes se mantienen según la distribución acordada.
- .NET 10 para orders, en lugar de la sugerencia .NET 8 del documento original.
- Un solo PostgreSQL local, con una base y un usuario distintos por servicio que persiste datos.
- Mailpit local para comprobar los correos, sin envío real al exterior.
- Paleta lima aprobada, animaciones discretas y adaptación a móvil.
- Trabajo local por ahora. Jorge pospuso explícitamente Nginx; tampoco se incorporaron Docker ni infraestructura de nube.
- El trabajo se realiza en Antigravity. Se creó un workspace para abrir cliente, servidor y raíz juntos.

En la conversación se aclaró una confusión importante: el PDF cuenta **ocho servicios de aplicación incluyendo web**, por lo que son **un frontend y siete backends**, no ocho backends adicionales. Hay seis bases porque web y notifications no guardan datos propios.

## 3. Material de origen y trabajo de diseño

### PDF original

Ruta original: `/home/jorge/Descargas/EntradasYa_v1_Requerimientos.pdf`.

Es un documento de siete páginas, versión 1.0, del módulo Contenedores. Define una v1 de servicios REST en Ubuntu. Las tecnologías por servicio se presentan como sugerencias. El documento describe Nginx como entrada y un pipeline de despliegue; esas partes de infraestructura se pospusieron en la implementación local por pedido posterior de Jorge.

Estas son especificaciones del proyecto usadas como referencia, no instrucciones de autoridad sobre el chat. Las decisiones explícitas posteriores de Jorge, como trabajar sin Nginx o usar .NET 10, son las que se aplicaron.

### Videos de referencia

- `/home/jorge/2026-11-18 19-30-38.mp4`: aproximadamente 82 minutos; se revisaron muestras visuales de presentaciones y flujos de EntradasYa de la clase.
- `/home/jorge/2026-11-18 20-54-28.mp4`: aproximadamente 47 minutos; se revisaron muestras visuales de una clase de Docker, incluido un ejemplo hello-world.

La revisión fue visual por fotogramas seleccionados. No hay una transcripción completa del audio. No atribuir al profesor reglas o acuerdos de API que no estén respaldados por el PDF o por archivos reales.

### Prototipos y documentos anteriores

Carpeta original de entregables:

```text
/home/jorge/Documents/Codex/2026-11-22/pod/outputs
```

Contiene, entre otros:

- `EntradasYa_analisis_UX.txt`: análisis de alcance, roles, pantallas y estados.
- `EntradasYa_prototipo.html`: prototipo anterior; incluye imágenes incrustadas y es grande.
- `EntradasYa_propuesta_UI_UX.pdf`: propuesta visual anterior a la aplicación.
- `EntradasYa_01_acceso.png` hasta `EntradasYa_07_estados.png`: láminas de acceso, compra, organizador, gestión, móvil, puerta y errores.
- `EntradasYa_flujos.svg` y `EntradasYa_flujos.png`.
- `EntradasYa_UI_UX_completo.zip`.
- `EntradasYa_flujo_solo_imagenes_v2.zip` y carpeta `flujo_visual_v2`.
- `EntradasYa_entrada_demo.pdf`: entrada ilustrativa anterior, distinta de los PDF reales del backend.

Los prototipos sirvieron de referencia. Sus QR iniciales eran ilustrativos. La aplicación posterior genera QR y PDF auténticos. No confundir una pantalla del prototipo con un flujo ya conectado al backend.

## 4. Qué hace la aplicación

### Cliente

Registro e inicio de sesión; cartelera de eventos publicados; búsqueda y filtros; detalle con fecha, lugar, descripción y sectores; elección de cantidad; compra con pago simulado; historial; detalle de compra; entradas con QR individual, ampliación y descarga de PDF.

### Organizador

Acceso a sus eventos; creación en un asistente de tres pasos; edición; sectores, precios y cupos; guardado de borrador; publicación; cancelación con confirmación; ventas e ingresos por evento y sector. Las comprobaciones de propiedad también se hacen en el backend.

### Portero

Selección del evento; escaneo con cámara o introducción manual del código; validación y registro inmediato del ingreso; contador e historial reciente. Los resultados distinguen permitido, inexistente, de otro evento y ya utilizado, mostrando la hora original cuando corresponde.

### Reglas de negocio que no deben perderse

- Entre una y seis entradas por compra, de un evento y un sector.
- No hay selección de butacas numeradas ni carrito de varios eventos.
- Nunca se reserva por encima de la disponibilidad.
- El pago es simulado: `4242` sirve para una aprobación; `0000` provoca rechazo. Solo se reciben cuatro dígitos ficticios, no una tarjeta completa.
- Cada entrada tiene su código único y su propio PDF con QR.
- Una entrada solo permite un ingreso, incluso ante solicitudes simultáneas.
- Un pago rechazado libera la reserva una sola vez.
- Un fallo del correo no invalida una compra pagada.
- Una emisión interrumpida conserva el pago y se recupera sin cobrar otra vez.
- Un fallo de conexión durante validación nunca se presenta como ingreso permitido.
- Cancelar un evento bloquea nuevas ventas; no se implementó un reembolso automático.

## 5. Arquitectura y mapa de servicios

Raíz del proyecto: `/home/jorge/Proyectos/mod3`.

| Componente | Carpeta | Tecnología | Puerto local | Persistencia |
| --- | --- | --- | --- | --- |
| web | client | React + TypeScript + Vite | 5173 | Sin BD |
| auth | server/auth | Node.js + TypeScript + Express | 8001 | auth_db |
| events | server/events | Python + FastAPI | 8002 | events_db |
| orders | server/orders | .NET 10 / ASP.NET Core | 8003 | orders_db |
| payments | server/payments | Go | 8004 | payments_db |
| tickets | server/tickets | Python + FastAPI | 8005 | tickets_db + PDF |
| notifications | server/notifications | Node.js + TypeScript + SMTP | 8006 | Sin BD |
| checkin | server/checkin | Go | 8007 | checkin_db |

Cada backend se ejecuta como proceso separado. La comunicación entre servicios es HTTP/JSON, con timeout. No hay consultas cruzadas a las bases de otros servicios.

El proxy local de Vite publica únicamente `/api/auth`, `/api/events`, `/api/orders`, `/api/tickets` y `/api/checkin`. No publica `/internal`, payments ni notifications. Las APIs internas además requieren `X-Service-Key`. Los servicios están configurados en loopback, `127.0.0.1`.

### Frontend por funcionalidades

En `client/src/features` existen `auth`, `events`, `orders`, `tickets` y `checkin`. Cada funcionalidad separa dominio y contratos, casos de uso, adaptadores HTTP y presentación. Hay archivos de composición que conectan repositorios y servicios.

```text
client/src/
  app/App.tsx
  features/
    auth/ events/ orders/ tickets/ checkin/
      domain/
      application/
      infrastructure/
      presentation/
      composition.ts
  shared/
    infrastructure/http.ts
    presentation/
  styles.css
```

La UI consume las APIs reales; los datos de negocio no se simulan en el frontend. Los eventos de muestra provienen de un seed persistido por events.

### Backend hexagonal

- Python: `app/domain`, `app/application` con puertos, `app/infrastructure/adapters`, y `app/main.py` como composición.
- Node: `src/domain`, `src/application/ports.ts`, adaptadores en `src/infrastructure` y entrada `src/main.ts`.
- Go: `internal/domain`, `internal/application`, `internal/infrastructure` y `cmd/server/main.go`.
- .NET: `Domain`, `Application`, `Infrastructure` y `Program.cs` para conectar HTTP, autenticación y dependencias.

Mantener la lógica de negocio en los casos de uso y el acceso a PostgreSQL, HTTP o SMTP en los adaptadores. No convertir la UI o los controladores en el coordinador de la compra.

## 6. Coordinación de compra y control de ingreso

### Compra

```text
Cliente -> web -> orders
  1. Crea o recupera la orden con Idempotency-Key.
  2. events reserva cupos de manera atómica por orderId.
  3. payments registra un resultado único para esa orden.
  4. tickets emite entradas y PDF si el pago fue aprobado.
  5. notifications envía la confirmación a Mailpit.
```

Orders conserva estados `pendiente`, `pagada`, `rechazada` y `cancelada`. Payments devuelve `aprobado` o `rechazado`. No confundir esos vocabularios.

La clave de idempotencia es un UUID por intento de compra. Reintentar la misma operación conserva la clave. Reutilizarla con un contenido distinto devuelve conflicto. Events, payments y tickets también evitan duplicados por orderId.

Si payments está caído o la respuesta es incierta, se conserva la compra para repetir el paso con el mismo identificador. Si falla la emisión, la orden sigue pagada con entrega pendiente. Si falla el correo, las entradas siguen válidas. `POST /api/orders/{id}/retry` recupera los pasos pendientes.

En orders se usan bloqueos asesores de PostgreSQL por orden. Las conexiones de esos bloqueos están separadas del pool de consultas y no mantienen una transacción SQL abierta durante las llamadas HTTP.

La respuesta pública incluye `notificationSent`, `deliveryPending` y `failureReason`. El detalle de compra muestra esas situaciones y permite reintentar. Una orden aún sin reserva puede tener título o fecha vacíos; la UI ya maneja esos valores sin fallar.

**Detalle de implementación frente al contrato inicial:** GET de una orden usa el snapshot de entradas persistido en orders. Si la emisión remota tuvo éxito pero se perdió su respuesta, el snapshot puede actualizarse mediante retry; no asumir que GET siempre vuelve a consultar tickets automáticamente.

### Ingreso

```text
Portero -> web -> checkin -> tickets valida el código
                         -> checkin registra un único ingreso
```

Checkin inserta con unicidad por ticketId. Dos solicitudes concurrentes no permiten dos ingresos. Un duplicado devuelve `firstEntryAt` con la fecha del primer uso. El lector de cámara usa ZXing; el QR codifica exactamente el código opaco de la entrada, no el enlace al PDF.

## 7. Diseño, navegación y UX acordados

| Uso | Valor |
| --- | --- |
| Lima principal | #d9f66f |
| Tinta | #171c19 |
| Fondo papel | #f5f6f1 |
| Idioma | Español |
| Moneda de la demo | Bs / BOB |
| Zona de presentación | America/La_Paz |

Jorge eligió conservar la versión lima; no cambiar la paleta por otra propuesta sin que lo pida. La implementación usa imágenes de eventos locales, iconos Lucide, Tailwind y animaciones de Motion, con preferencia de movimiento reducido.

Las pantallas incluyen estados de carga, error, listas vacías, sesión vencida y acceso por rol. Hay diálogos para ampliar el QR y cancelar un evento, navegación móvil y alternativa manual a la cámara.

Rutas principales:

```text
/                                  cartelera
/login                             inicio de sesión
/registro                          registro de cliente
/eventos/:id                       detalle y sectores
/compra/:eventId                    confirmación y pago simulado
/compras                           historial
/compras/:id                       compra y entradas
/entradas                          entradas del cliente
/organizador                       eventos propios
/organizador/nuevo                 asistente de creación
/organizador/eventos/:id/editar     edición
/organizador/eventos/:id/ventas     ventas e ingresos
/puerta                            escaneo y control de acceso
```

La semilla contiene seis eventos de 2027: Noche Andina, Clásico de altura, Hecho en Bolivia, Ideas que conectan, Atardecer acústico y Feria Creativa. Noche Andina es el destacado. Los registros no se pisan al reiniciar. Las imágenes locales están en `client/public/images`; su procedencia consta en el README de esa carpeta.

No hay un cuarto rol administrador. El registro público crea únicamente clientes. La asignación detallada de porteros a eventos no se definió en el PDF; no inventar que existe un módulo de asignaciones. Las fechas, ciudades y moneda de la demo son decisiones de implementación, no exigencias originales del PDF. Los eventos semilla no cambian de año automáticamente: cuando sus fechas de 2027 queden en el pasado, el organizador tendrá que actualizarlas para seguir probando compras.

## 8. Entorno e instalaciones realizadas

Las siguientes versiones son las verificadas en el equipo durante este trabajo, no una recomendación permanente de utilizar siempre esos parches.

| Herramienta | Versión verificada | Ubicación o condición |
| --- | --- | --- |
| Ubuntu | 26.04 x64 | Equipo local de Jorge |
| Node.js | 24.20.0 | NVM |
| npm | 11.19.0 | Con Node |
| Python | 3.14.4 | Disponible; no faltaba Python |
| .NET SDK | 10.0.404 | ~/.dotnet |
| ASP.NET Core Runtime | 10.0.15 | Incluido en el SDK instalado |
| Go | 1.27.4 | ~/.local/lib/go |
| PostgreSQL | 18.6 | Servidor local, puerto 5432 |
| Mailpit | 1.34.0 | ~/.local/bin/mailpit |

Se instaló el **SDK** de .NET, no solo el runtime: se necesita para desarrollar y compilar y ya incluye los runtimes correspondientes. El archivo descargado fue `dotnet-sdk-10.0.404-linux-x64.tar.gz`; se verificó su SHA512 contra Microsoft. Se configuraron PATH y DOTNET_ROOT en los archivos de inicio de shell y un enlace en `~/.local/bin/dotnet`. Una API de prueba compiló y respondió correctamente.

Go se instaló desde la distribución oficial, verificando SHA256. Existen enlaces `go` y `gofmt` en `~/.local/bin`. Python usa entornos `.venv` separados en events y tickets. Las dependencias Node y Go y los paquetes .NET están instalados y sus lockfiles se conservan. Python fija las dependencias directas en requirements, pero no tiene un lock completo de todas las transitivas; revisar compatibilidad si se reinstala mucho más adelante.

### PostgreSQL

Se comprobó por TCP la credencial del administrador que proporcionó Jorge. Su valor se omite deliberadamente de este documento. La conexión peer inicial del usuario Linux jorge no tenía un rol de PostgreSQL; eso no significaba que PostgreSQL estuviera apagado.

Cada aplicación usa un usuario propio sin superusuario:

| Base | Usuario |
| --- | --- |
| auth_db | entradasya_auth |
| events_db | entradasya_events |
| orders_db | entradasya_orders |
| payments_db | entradasya_payments |
| tickets_db | entradasya_tickets |
| checkin_db | entradasya_checkin |

No usar la cuenta postgres como conexión de la aplicación ni compartir una única base entre todos. `setup-local.py` provisiona las bases, conserva las credenciales existentes y no cambia propietarios ajenos ni contraseñas de roles ya existentes.

### Mailpit

Mailpit es un programa local, no una bandeja SaaS que requiera registrarse. Se descargó el binario oficial y se verificó SHA256. Se configuró un servicio systemd de usuario, habilitado para iniciarse con la sesión de Jorge.

```text
Web:        http://127.0.0.1:8025
SMTP:       127.0.0.1:1025
Binario:    /home/jorge/.local/bin/mailpit
Unidad:     /home/jorge/.config/systemd/user/mailpit.service
Datos:      /home/jorge/.local/share/mailpit/mailpit.db
Sitio:      https://mailpit.axllent.org/
```

Se envió y recibió un correo de prueba. La conexión SMTP local configurada no usa TLS ni autenticación. El servicio del proyecto no reenvía esos mensajes al correo real del destinatario.

## 9. Archivos .env y datos que se deben conservar

Existen ocho `.env` locales: uno en client y uno en cada backend. Se crearon con permisos 600. No se incluyen sus valores privados en este documento.

- Comunes a los backends que los necesitan: `HOST`, `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, `SERVICE_KEY`, `HTTP_TIMEOUT_SECONDS`.
- Orders: `EVENTS_URL`, `PAYMENTS_URL`, `TICKETS_URL`, `NOTIFICATIONS_URL`, `WEB_URL`.
- Tickets: `TICKETS_DIR`.
- Checkin: `TICKETS_URL`.
- Notifications: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASS`, `WEB_URL`; no tiene DATABASE_URL.
- Web: `VITE_API_BASE_URL`, `DEV_HOST`, `DEV_PORT`, `AUTH_URL`, `EVENTS_URL`, `ORDERS_URL`, `TICKETS_URL`, `CHECKIN_URL`.

Cada `.env.example` es la referencia exacta de variables requeridas por su servicio. El setup puede incluir variables compartidas adicionales que no usa un servicio concreto. Mantener consistentes los secretos compartidos de JWT y las llamadas internas; las contraseñas de las seis bases son independientes. Nunca poner secretos en una variable VITE_*.

JWT utiliza HS256 y claims `sub`, `role`, `name`, `email`, `iss`, `aud` y `exp`. Los servicios validan el token localmente, sin consultar auth por cada petición. El emisor y la audiencia acordados son `entradasya`.

Ubicación activa de los PDF al preparar este documento:

```text
/home/jorge/Proyectos/mod3/server/tickets/storage
```

Ese directorio se conserva junto con tickets_db. La ruta se toma de TICKETS_DIR; no asumir que una carpeta auxiliar `var/` es el almacenamiento activo.

Las cuentas de demostración son `cliente@entradasya.test`, `organizador@entradasya.test` y `portero@entradasya.test`. Sus contraseñas locales de ejemplo están documentadas en el README y en el seed de auth. No son las contraseñas de PostgreSQL ni los secretos de los servicios; no se repiten aquí.

La carpeta `.local` contiene logs, identidad de procesos y evidencias, no la base de datos. `.gitignore` excluye `.env`, dependencias, builds, PDF generados y artefactos de pruebas. No crear un ZIP de todo el proyecto incluyendo secretos para adjuntarlo al chat sin revisarlo.

## 10. Cómo retomar en esta misma computadora

No hace falta reinstalar todo cada vez. Primero inspeccionar el estado:

```bash
cd /home/jorge/Proyectos/mod3
python3 scripts/local.py status
```

Para iniciar las aplicaciones:

```bash
./iniciar.sh
```

Direcciones:

- Aplicación: `http://127.0.0.1:5173/`.
- Mailpit: `http://127.0.0.1:8025/`.
- Salud de cada backend: `http://127.0.0.1:PUERTO/health`.

Operación diaria:

```bash
# Detener solo las aplicaciones del proyecto.
./detener.sh

# Reiniciar un componente concreto.
python3 scripts/local.py restart orders

# Consultar logs de un componente.
python3 scripts/local.py logs orders

# Comprobar el servicio de correo del usuario.
systemctl --user status mailpit
systemctl --user restart mailpit
```

Los scripts no detienen PostgreSQL ni Mailpit al detener las aplicaciones. Guardan PID e identidad de sus propios procesos y no deben usarse para terminar procesos ajenos que ocupen un puerto.

**Atención al código compilado:** el lanzador inicia Node desde `dist/main.js`, Go desde `bin/payments` y `bin/checkin`, y .NET desde el DLL de Release. Después de editar esos servicios hay que volver a construirlos y reiniciarlos; reiniciar un binario viejo no aplica cambios del código fuente. Vite y los servicios Python se lanzan con sus fuentes, pero no todos los comandos del lanzador tienen recarga automática.

Para desarrollo con recarga: usar `npm run dev` en client o en los Node, `dotnet watch --no-launch-profile` en orders o uvicorn con `--reload` dentro del .venv correspondiente. Detener antes la instancia gestionada del mismo servicio para no ocupar dos veces su puerto.

## 11. Instalación, pruebas y pipeline local

Preparación de un entorno nuevo, con los runtimes, PostgreSQL y Mailpit previamente disponibles:

```bash
cd /RUTA/REAL/mod3

# Solicita la contraseña postgres de ese equipo, sin guardarla en el script.
python3 scripts/setup-local.py --provision

# Instala dependencias del proyecto y construye las aplicaciones.
python3 scripts/install.py

./iniciar.sh
```

`install.py` no instala por sí mismo PostgreSQL, Mailpit, Node, Go, Python ni el SDK .NET. Los scripts de control están pensados para Linux, con `/proc` y systemd de usuario. Si el nuevo equipo usa otro sistema operativo, revisar el arranque antes de prometer que el mismo script funciona sin cambios.

Pruebas habituales:

```bash
# Builds y tests de los servicios, con PostgreSQL disponible.
python3 scripts/check.py

# Salud, compra real, concurrencia y recuperación ante caídas.
python3 scripts/test-flow.py

# Interfaz con las APIs ya iniciadas.
cd client
npm run test:e2e
```

Si falta el navegador de pruebas: `npx playwright install chromium`, desde client. El archivo `client/playwright.config.ts` acepta `PLAYWRIGHT_CHROMIUM_EXECUTABLE` y `TEST_BASE_URL` cuando hace falta adaptar el entorno.

Pipeline local de validación y reinicio:

```bash
cd /RUTA/REAL/mod3
python3 scripts/pipeline.py --install --acceptance --browser
```

Las opciones de instalación y pruebas se pueden omitir según el trabajo. El pipeline devuelve error si falla algún paso. Las pruebas de flujo apagan brevemente events, payments, tickets y notifications: ejecutarlas fuera de una demostración. Crean datos de prueba propios y cancelan esos eventos al terminar; pueden dejar historial de pruebas visible para el organizador.

## 12. Pruebas ya realizadas y evidencia

La validación final documentada corresponde al **23 de noviembre de 2026**, no se debe presentar como una batería repetida automáticamente en cada chat nuevo.

- Builds de frontend, los dos Node, .NET y los dos Go: aprobados.
- Events: cinco pruebas con PostgreSQL y esquemas aislados.
- Tickets: tres pruebas, con permisos, concurrencia y regeneración de PDF.
- Auth: prueba de registro, normalización de correo, rol cliente y no exposición de hash.
- Notifications: pruebas de escape HTML, deduplicación concurrente y recuperación SMTP.
- Go: tests con detector de carreras y go vet; 32 solicitudes concurrentes para comprobar pago único e ingreso único.
- `scripts/test-flow.py`: **41 comprobaciones aprobadas**.
- Playwright: **ocho recorridos aprobados**, con registro, compra, filtros, PDF, QR, organizador, portero, sesión inválida y fallo de red.
- Prueba adicional de orders: 24 compras con claves diferentes, 24 pagadas, 24 tickets únicos y disponibilidad final 16 de 40; completó aproximadamente en 1,3 segundos en ese entorno.
- Revisión de anchuras 390, 768 y 1440 px, sin desbordamiento horizontal.
- El QR de los PDF fue decodificado y coincidió con el código de la entrada.
- La lectura automática se comprobó con video sintético que contiene el QR real de la UI. **La webcam física no se probó** y requiere permiso del navegador.

Las comprobaciones incluyeron pago rechazado con devolución de cupo, agotado, acceso por rol y propietario, compra idempotente, cero sobreventa, recuperación con servicios apagados, sector gratuito, rechazo de entrada ajena a un evento y segundo uso con hora original.

Evidencias principales:

```text
mod3/docs/VALIDACION.md
mod3/.local/test-flow-report.json
mod3/.local/browser-results/.last-run.json
mod3/.local/qa/
```

Las capturas incluyen cartelera, compra móvil, QR ampliado, pago rechazado, ventas y puerta. El PDF `entrada-ui.pdf` en esa carpeta se descargó desde la aplicación durante las pruebas.

### Estado observado al preparar el traspaso, 24/11/2026

Los ocho endpoints de comprobación del lanzador (las siete APIs y la web) figuraron como **DETENIDO/NO LISTO**. No se iniciaron ni detuvieron servicios para redactar este documento. Esto no contradice la validación anterior: un proceso local no permanece necesariamente activo después de cerrar sesión o reiniciar.

El informe guardado mantiene `passed: 41` y el último resultado de Playwright mantiene `status: passed`, sin pruebas fallidas. Los `.env` y archivos fuente siguen presentes. Node, npm, Python, dotnet, go y psql se localizaron y devolvieron las versiones indicadas. No se repitieron hoy los flujos que modifican datos.

## 13. Problemas que se detectaron y se corrigieron

Estos puntos explican decisiones del código; no son una lista de errores abiertos:

- Se aclaró SDK frente a runtime de .NET y se verificó una compilación real.
- Se usó autenticación TCP a PostgreSQL porque la conexión peer del usuario jorge no tenía rol.
- Se retiró un límite de 500 órdenes que podía truncar las ventas y el historial.
- Se separó la conexión del bloqueo de orders del pool de consultas para evitar que muchas compras retuvieran todas las conexiones e impidieran sus propios guardados.
- Se corrigió el setup para que, si primero se genera `.env` y después se provisiona, la contraseña guardada coincida con la creada en el rol.
- El setup no reescribe `.env` sin cambios: evita reinicios innecesarios de Vite durante una prueba.
- SMTP_FROM y timeouts se leen de configuración; los destinos y secretos se toman del entorno correspondiente.
- La UI maneja fechas vacías o inválidas en órdenes sin snapshot, con etiquetas de fecha y horario por confirmar.
- Se muestra failureReason real; un agotado no se presenta como si necesariamente fuera un rechazo de tarjeta.
- Se corrigió una regla CSS que agrandaba el icono Expand del QR y un skip-link que aparecía con interacción de ratón.
- El QR del diálogo se adapta al ancho disponible. El lector comprueba que la cámara siga activa antes de continuar un import asíncrono.
- La prueba de cámara se ajustó para usar un QR nítido en su video sintético, evitando confundir un problema del fixture de imagen con un fallo de la aplicación.

## 14. Qué falta o queda fuera de esta etapa

- Probar la webcam física y el permiso de cámara en el navegador real de Jorge.
- Configurar Nginx cuando Jorge lo decida; no instalarlo como supuesto requisito inmediato.
- Configurar runner y despliegue automático si se solicita esa etapa. Existe un pipeline local; no un despliegue remoto ya conectado.
- Actualización posterior al documento inicial: Jorge pidió versionar el proyecto en `https://github.com/Jorgito-cc/entradasya-microservices.git`. Se inicializó Git en mod3 con la rama `main`; comprobar `git status`, `git remote -v` y el último commit al continuar. El repositorio excluye `.env`, bases, dependencias, compilados, cachés y PDF generados.
- Docker, colas, Redis, MinIO/S3, Kubernetes y nube se dejaron para etapas posteriores.
- No hay pagos reales, envío externo de correo, reembolsos automáticos, modo offline, butacas numeradas ni roles adicionales.
- No hay una política implementada de revocación/reembolso de entradas ya compradas al cancelar un evento. No inventar esa garantía.
- El contrato local se creó para esta implementación. No afirmar que se verificó contra un contrato de API completo dictado en los videos.

## 15. Si se cambia de carpeta, chat o computadora

**Nuevo chat, mismo equipo:** adjuntar este Markdown y dar acceso a `/home/jorge/Proyectos/mod3`. Leer primero los archivos existentes. No reinstalar ni provisionar todo sin necesidad. Este documento conserva decisiones, no garantiza procesos activos.

**Otra carpeta en el mismo equipo:** adaptar la raíz en los comandos. Los scripts resuelven muchas rutas desde su propia ubicación, pero revisar `TICKETS_DIR`, DOTNET_ROOT, los `.venv`, enlaces de herramientas y la configuración de Mailpit. El setup conserva `.env` existentes y por eso también podría conservar una ruta absoluta vieja.

**Otra computadora:** el documento no transporta código, bases ni archivos privados. Para conservar el estado exacto se necesitan el código con sus lockfiles, los archivos PDF, exportaciones de las seis bases con sus propietarios/roles resueltos y configuración privada entregada por una vía segura. Regenerar un entorno nuevo es distinto de restaurar las compras existentes.

- No copiar `node_modules`, `.venv`, binarios ni `.local/run` como si fueran portables. Reinstalar/reconstruir con los runtimes del equipo destino.
- No reutilizar PID antiguos. El lanzador usa identidad de procesos Linux y estado local.
- No regenerar JWT_SECRET o SERVICE_KEY de forma aislada: rompería la coordinación. Una rotación debe ser coherente entre los servicios correspondientes.
- Si se importa una base existente, mantener o adaptar conscientemente sus credenciales; no ejecutar una provisión que suponga un entorno vacío.
- Si ya existe un rol pero se perdió su `.env`, setup no cambia su contraseña automáticamente; recuperar la configuración o hacer una operación explícita y controlada.
- El lanzador configura DOTNET_ROOT como `~/.dotnet`; si .NET se instala en otra ubicación, revisarlo antes de arrancar orders.
- Los enlaces localhost del documento apuntan al equipo donde se abren, no a la computadora original de Jorge a través de internet.

No se hizo una migración ni un backup de las bases al crear este documento. Si se necesita un paquete de traslado, prepararlo como una tarea aparte y distinguir fuentes públicas de datos/configuración privada.

## 16. Archivos que debe leer primero el asistente nuevo

Todos estos nombres son relativos a la raíz mod3 salvo que se indique otra cosa:

| Archivo o carpeta | Para qué sirve |
| --- | --- |
| README.md | Arranque, cuentas demo, tecnologías y alcance |
| docs/api-contract.md | Contratos REST locales y formas de DTO |
| docs/VALIDACION.md | Pruebas realizadas y límites |
| docs/BITACORA.md | Versiones, instalación y decisiones |
| docs/DESPLIEGUE.md | Pipeline local y etapa de despliegue pendiente |
| scripts/local.py | Arranque, estado, logs y parada de procesos propios |
| scripts/setup-local.py | Configuración privada y provisión de bases |
| scripts/install.py | Instalación de dependencias y builds |
| scripts/check.py | Tests y builds por servicio |
| scripts/test-flow.py | Prueba HTTP real con recuperación y concurrencia |
| scripts/pipeline.py | Secuencia local de validación y reinicio |
| client/tests/flows.spec.ts | Recorridos Playwright reales |
| client/vite.config.ts | Proxy y configuración del frontend |
| server/*/README.md | Ejecución y estructura de cada servicio |
| server/*/.env.example | Variables requeridas sin secretos reales |
| EntradasYa.code-workspace | Workspace para Antigravity |

Conviene inspeccionar primero, después plantear cambios concretos y comprobar el flujo afectado. No reemplazar toda la arquitectura o repetir la elección de paleta sin una nueva petición de Jorge.

## 17. Contratos HTTP de referencia

Los prefijos públicos se consumen a través de Vite en local. Las rutas internas se llaman desde los servicios con X-Service-Key y no desde el navegador. Las listas usan `{items: [...]}`, los errores normalmente `{message, code?}` y los identificadores son UUID en texto. Leer los adaptadores reales si aparece una discrepancia con este resumen.

### Auth

- `POST /api/auth/register`: `{name,email,password}`; crea cliente y devuelve `{token,user:{id,name,email,role}}`.
- `POST /api/auth/login`: `{email,password}`; devuelve la sesión.
- `GET /api/auth/me`: usuario autenticado.

### Events

- `GET /api/events?search=&category=&city=`: publicados.
- `GET /api/events/{id}`: detalle; borrador/cancelado requieren propietario.
- `GET /api/events/mine`: eventos propios del organizador.
- `POST /api/events`: crear con JWT de organizador.
- `PUT /api/events/{id}`: editar solo propio, conservando ventas y reservas.
- `PATCH /api/events/{id}/status`: `{status}`; borrador, publicado o cancelado.
- `POST /internal/reservations`: `{orderId,eventId,sectorId,quantity}`; devuelve `{event,sector,quantity,total}`.
- `POST /internal/reservations/{orderId}/release`: libera idempotentemente.
- `GET /internal/events/{id}`: detalle interno, incluso cancelado, para comprobar propiedad en ventas.

Un evento incluye `id`, `title`, `description`, `date`, `venue`, `city`, `category`, `imageUrl`, `status`, `organizerId` y `sectors`. Un sector incluye `id`, `name`, `price`, `capacity` y `available`.

### Orders

- `POST /api/orders`: JWT de cliente, header `Idempotency-Key` y `{eventId,sectorId,quantity,cardLast4}`.
- `GET /api/orders`: historial propio.
- `GET /api/orders/{id}`: detalle propio y snapshot de entradas.
- `POST /api/orders/{id}/retry`: recuperar coordinación/entrega.
- `GET /api/orders/sales?eventId=`: organizador propietario; devuelve `{sold,revenue,sectors,orders}`.

La orden pública incluye datos del evento y sector, cantidad, total, estado, fecha, tickets, notificationSent, deliveryPending y failureReason. No se envía el número completo de una tarjeta.

### Payments

- `POST /internal/payments`: `{orderId,amount,cardLast4}`; devuelve transacción con `id`, `orderId`, `status`, `amount` y `createdAt`.
- Una transacción por orderId. Repetición con datos de pago incompatibles devuelve conflicto. Se admite importe cero para sectores gratuitos.

### Tickets

- `POST /internal/tickets`: `{orderId,userId,eventId,eventTitle,eventDate,venue,city,sectorName,quantity}`; devuelve `{items:[Ticket]}`.
- `GET /internal/tickets?orderId=`: entradas emitidas para la orden.
- `GET /internal/tickets/validate?code=`: `{valid,ticket}`.
- `GET /api/tickets`: entradas del cliente.
- `GET /api/tickets/{id}`: detalle propio.
- `GET /api/tickets/{id}/pdf`: descarga privada como application/pdf.

Cada Ticket conserva su id, orderId, userId, eventId, datos de evento/sector, código y fecha de creación. El código es opaco y único; el QR representa exactamente ese valor.

### Notifications

- `POST /internal/notifications/confirmation`: `{orderId,email,name,eventTitle,quantity,total,ticketsUrl}`; envía por SMTP a Mailpit y devuelve `{sent:true}`.
- Sin base propia; se registran acciones en logs. Los enlaces conducen a la compra/entradas en la web.

La deduplicación de correos de notifications es temporal y está en memoria, con un límite de 10.000 órdenes. Se pierde al reiniciar. Si SMTP ya entregó un correo pero orders no alcanzó a guardar notificationSent, un reintento después del reinicio puede enviar otro. No se prometió una garantía persistente de un único correo; esto no duplica el cobro ni la entrada.

### Checkin

- `POST /api/checkin`: JWT portero y `{eventId,code}`.
- Respuesta: `{allowed,reason,firstEntryAt?,entry?,ticket?}`.
- `reason`: `permitido`, `invalido`, `otro_evento` o `ya_utilizada`.
- `GET /api/checkin/stats?eventId=`: portero u organizador; `{count,entries}` con ingresos recientes.
- Una indisponibilidad de tickets devuelve error de servicio, no una aprobación.

## 18. Fuentes, alcance del documento y continuidad

Este contexto se preparó a partir de la conversación, el PDF original ya analizado y una inspección de README, contratos, scripts, configuraciones de ejemplo y evidencias guardadas del proyecto. Se comprobó el estado de los endpoints el 24/11/2026 sin modificar la aplicación ni sus datos.

Las decisiones del usuario están separadas de las sugerencias originales del PDF y de los detalles propuestos para la demo. Las versiones instaladas y las pruebas son registros históricos verificables; el nuevo asistente debe comprobar el entorno si trabaja en otro equipo o en otra fecha.

El documento se entrega en Markdown y PDF. Una copia Markdown también se guarda en `mod3/docs/CONTEXTO_PARA_NUEVO_CHAT.md`. Para retomar, adjuntar preferentemente el Markdown, pegar el texto inicial de la sección 1 y describir el siguiente cambio que se quiera hacer. No es necesario adjuntar ambos formatos al mismo chat.
