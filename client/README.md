# EntradasYa · Web

React + TypeScript + Vite, Tailwind CSS y Motion. Interfaz responsive en español con catálogo, autenticación, compra simulada, entradas QR/PDF, espacio organizador y control de puerta con cámara real.

## Ejecutar

```bash
npm install
cp .env.example .env # solo si todavía no existe
npm run dev
```

Abrir http://127.0.0.1:5173. Los siete servicios deben estar ejecutándose según la documentación de `../server` y `../docs/api-contract.md`. El servidor Vite envía `/api/auth`, `/api/events`, `/api/orders`, `/api/tickets` y `/api/checkin` a sus puertos locales; el navegador no accede a rutas internas.

```bash
npm run typecheck
npm run build
```

`npm run preview` muestra los archivos estáticos de producción; para operar APIs con ese build se necesita un servidor que provea el mismo enrutamiento de `/api`. El entorno de desarrollo completo usa `npm run dev` y no requiere nginx.

## Arquitectura

`src/features/{auth,events,orders,tickets,checkin}` separa `domain` (modelos y puertos), `application` (casos de uso), `infrastructure` (adaptadores HTTP) y `presentation` (pantallas y componentes). Cada `composition.ts` inyecta su repositorio; la UI consume los casos de uso y no realiza fetch. `src/shared` contiene HTTP, formato, estados y layout comunes; `src/app` compone rutas y controles por rol.

Las compras mandan únicamente 4 dígitos ficticios. `4242` aprueba y `0000` rechaza. La clave de idempotencia se conserva ante errores de red. La sesión se valida con `/me`; un 401 lleva a iniciar sesión de nuevo. La autorización real permanece en los servicios.

La cámara QR necesita permiso del navegador; localhost/127.0.0.1 funciona como contexto seguro. Siempre se puede pegar el código manualmente. Los QR codifican exactamente el código emitido por tickets; no hay datos ficticios de eventos, compras o entradas en la UI.

Imágenes ilustrativas locales de Unsplash: concierto `photo-1492684223066-81342ee5ff30`, deportes `photo-1461896836934-ffe607ba8211`, feria `photo-1511795409834-ef04bbd61622`, charla `photo-1475721027785-f74eccf877e2`. La aplicación funciona sin cargar imágenes o fuentes desde terceros.
