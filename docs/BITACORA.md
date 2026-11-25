# Bitácora de instalación y desarrollo

## 23 de noviembre de 2026 — entorno local Ubuntu 26.04 x64

- Node 24.20.0 y npm 11.19.0 ya disponibles mediante NVM.
- Python 3.14.4 disponible; se verificó venv. Se crearon entornos independientes para events y tickets. Dependencias directas fijadas en requirements y pruebas de compatibilidad realizadas.
- Instalado SDK .NET 10.0.404 en `~/.dotnet`, con ASP.NET Core Runtime 10.0.15 incluido. Se verificó SHA512 contra Microsoft y una API de prueba compiló y respondió HTTP200. PATH configurado y acceso por `~/.local/bin/dotnet`.
- .NET 10 reemplaza la sugerencia .NET 8 del PDF por decisión acordada con el usuario. Se utiliza net10.0 y NuGet con lockfile.
- Instalado Go 1.27.4 desde la distribución oficial, SHA256 verificado, en `~/.local/lib/go`; symlinks go/gofmt en `~/.local/bin`.
- PostgreSQL 18.6 ya activo en 127.0.0.1:5432. La conexión peer del usuario jorge no tenía rol de BD; se usó autenticación TCP del administrador para crear seis roles sin privilegios globales y seis bases exclusivas. Las aplicaciones usan sus propios usuarios, nunca postgres.
- Creado un `.env` privado por servicio y para Vite, con secretos aleatorios compartidos solo donde es necesario. No se guarda la contraseña del administrador.
- Instalado Mailpit 1.34.0 en `~/.local/bin`, con SHA256 verificado y servicio systemd de usuario. UI127.0.0.1:8025, SMTP127.0.0.1:1025 y almacenamiento persistente en `~/.local/share/mailpit`. Prueba SMTP recibida.
- UI acordada: lima #d9f66f, tinta #171c19, fondo #f5f6f1. React/TypeScript por funcionalidades, Tailwind y Motion. Los datos de eventos y compras provienen de las APIs.
- Revisión de consistencia detectó y corrigió truncamiento de ventas en500 órdenes, agotamiento del pool por locks de coordinación y contraseñas distintas al generar `.env` antes de provisionar. El setup conserva credenciales existentes; las conexiones de locks están separadas del pool de consultas.
- Pruebas iniciales de aceptación HTTP:38 comprobaciones aprobadas. Incluyen pago, PDF, correo, acceso por rol/propiedad, idempotencia, concurrencia, agotado, rechazo0000, fallo de notifications, recuperación de tickets y payments, doble escaneo con hora original y sector gratuito.
- Los tests Python y Go utilizan datos propios, esquemas temporales o identificadores únicos. El test de flujo cancela los eventos de prueba al terminar.
- Validación final:41 comprobaciones HTTP y8 recorridos Playwright aprobados. Compra, QR ampliado, PDF, rol organizador y portero verificados; lector automático probado con video sintético de un QR real. Detalles en VALIDACION.md.

## Decisiones de alcance

Sin Nginx, Docker ni despliegue remoto por pedido del usuario. Vite funciona como proxy local durante el desarrollo. Se entrega pipeline de validación/ejecución local; la conexión a una rama remota y un runner se configura en una etapa posterior.

Las órdenes pagadas sobreviven a fallos de emisión o correo y se recuperan mediante retry con el mismo identificador. Cancelar un evento bloquea nuevas ventas; no aplica reembolsos automáticos, que no están definidos en la v1.
