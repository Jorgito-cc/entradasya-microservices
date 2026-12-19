# Estado y pasos de la práctica de Kubernetes

Para el detalle de la clase, consulta [LO_QUE_EL_INGENIERO_PIDE.md](LO_QUE_EL_INGENIERO_PIDE.md). Para la lista completa de lo que tenemos y lo que falta, consulta [diegoestofalta.md](diegoestofalta.md).

## Qué está preparado en el repositorio

- Cada microservicio (`auth`, `events`, `orders`, `payments`, `tickets`, `notifications` y `checkin`) tiene su propio `k8s/<nombre>.yaml` con `Deployment` y `Service`.
- El frontend tiene `k8s/client.yaml`, también con `Deployment` y `Service`.
- PostgreSQL y Mailpit tienen `k8s/postgres.yaml` y `k8s/mailpit.yaml`. El primero incluye el `StatefulSet` y la inicialización de las seis bases.
- `k8s/kustomization.yaml` reúne todos esos archivos para aplicarlos juntos. El script `scripts/k8s-local.py` crea el clúster local con kind, construye y carga las ocho imágenes, crea los secretos a partir de los `.env` locales y aplica los manifiestos.
- Cada uno de los ocho componentes ya tiene Dockerfile y `.env.example` sin credenciales reales. Los `.env` privados y el directorio `.local/` están excluidos de Git.
- El frontend publica `127.0.0.1:5173`; los demás servicios quedan dentro del clúster. Sus datos locales se guardan bajo `.local/k8s/data/`.

## Qué se comprobó y qué falta

Se comprobó la sintaxis del script y que `kubectl kustomize k8s` genera **21 recursos**, todos en el namespace `entradasya`, sin incluir secretos. También se revisó que existen los ocho Dockerfile y los ocho `.env.example`.

**Pendiente:** completar el arranque de todos los contenedores en kind y comprobar que estén listos. No se realizó la prueba funcional del flujo de compra. Por eso este documento no afirma que el despliegue completo ya funciona. La grabación o presentación para la clase también queda a cargo del equipo.

## Pasos para terminarlo localmente

1. Iniciar Docker y verificar que `kind` y `kubectl` estén instalados. En esta computadora el script también puede encontrarlos en `.local/k8s/bin/`.
2. Tener los `.env` reales de `client/` y `server/*/` en una carpeta local. Usar cada `.env.example` como referencia; nunca subir los `.env` reales a Git.
3. Desde la raíz del repositorio, iniciar el clúster y los componentes:

   ```bash
   python3 scripts/k8s-local.py up --env-root /home/jorge/Proyectos/mod3
   ```

4. Comprobar el estado y revisar cualquier componente que no esté listo:

   ```bash
   python3 scripts/k8s-local.py status
   kubectl --context kind-entradasya-local -n entradasya get deployments,statefulsets
   kubectl --context kind-entradasya-local -n entradasya logs deployment/orders
   ```

5. Cuando todos estén listos, abrir `http://127.0.0.1:5173`. Si el equipo decide hacer la prueba funcional, seguir `docs/VALIDACION.md` y registrar el resultado.

La guía de instalación y uso detallada está en [KUBERNETES-LOCAL.md](KUBERNETES-LOCAL.md).

## Cómo explicarlo al ingeniero

«Preparamos un manifiesto YAML por microservicio y otro para el frontend. Cada aplicación tiene un Deployment y un Service. PostgreSQL y Mailpit son auxiliares separados. Kustomize reúne los archivos y kind permite ejecutarlos localmente. Antes de afirmar que funciona todo, nos falta comprobar que los pods arranquen y hacer la demostración solicitada».
