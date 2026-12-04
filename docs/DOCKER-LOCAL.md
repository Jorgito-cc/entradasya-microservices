# EntradasYa con Docker Desktop

La práctica genera 8 imágenes locales, una por API y otra para la web. Se construyen con `docker build` y se ejecutan con `docker run` en la red `entradasya-local`, sin Docker Compose. Mailpit aporta un contenedor auxiliar para comprobar los correos.

## Preparar y arrancar

Abre Docker Desktop y deja PostgreSQL de Windows escuchando en el puerto 5432. Desde PowerShell en la raíz del proyecto:

```powershell
docker version
powershell -ExecutionPolicy Bypass -File .\scripts\docker-local.ps1 Build
powershell -ExecutionPolicy Bypass -File .\scripts\docker-local.ps1 Up
powershell -ExecutionPolicy Bypass -File .\scripts\docker-local.ps1 Status
```

- Web: http://127.0.0.1:5173
- Bandeja de prueba: http://127.0.0.1:8025
- Salud de las APIs: `/health` en los puertos 8001 a 8007. Todos los puertos publicados están ligados al loopback de Windows.

Cada API conserva su usuario y base en PostgreSQL de Windows. El script lee los `.env` originales, prepara copias ignoradas por Git en `.local/docker/` y ajusta las direcciones para Docker. Las bases se alcanzan mediante `host.docker.internal`. Los PDF nuevos y los mensajes de Mailpit usan los volúmenes `entradasya-tickets-data` y `entradasya-mailpit-data`.

`Up` reutiliza los contenedores existentes del proyecto. Si acabas de cambiar una imagen o un `.env`, detén y elimina el contenedor específico de EntradasYa que quieras actualizar y vuelve a ejecutar `Up`. Conserva los volúmenes. `Down` detiene los contenedores de EntradasYa y deja las imágenes, los volúmenes y PostgreSQL disponibles.

## Pruebas

```powershell
python .\scripts\test-flow.py --docker
Set-Location .\client
npm.cmd run test:e2e
```

El flujo de API reinicia cuatro contenedores del proyecto para probar recuperación. Ejecuta Playwright después, con todo el entorno activo. Si falta el navegador de Playwright, instálalo con `npx.cmd playwright install chromium` desde `client`.

## Qué mostrar en la defensa

Abre el Dockerfile de Events y muestra la imagen base, la instalación de dependencias y el arranque de FastAPI. Luego:

```powershell
docker build -t entradasya/events:v1 .\server\events
docker run --rm -d --name entradasya-events-demo --network entradasya-local --env-file .\.local\docker\events.env -p 127.0.0.1:18002:8002 entradasya/events:v1
Invoke-RestMethod http://127.0.0.1:18002/health
docker stop entradasya-events-demo
```

En **Images → Local**, busca `entradasya/` para ver las ocho imágenes. En **Containers**, busca `entradasya-` para ver las instancias en ejecución y sus logs. PostgreSQL está en Windows y se ve desde pgAdmin. El contenedor Mailpit se muestra aparte de las ocho aplicaciones.
