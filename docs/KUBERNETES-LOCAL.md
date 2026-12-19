# EntradasYa en Kubernetes local

La clase del 18/12/2026 muestra un despliegue de microservicios con `Deployment`, `Service`, comprobaciones de salud y un único frontend accesible desde fuera del clúster. Esta práctica adapta ese esquema a **kind en esta computadora**. No crea recursos en Azure, AWS ni Google Cloud.

## Qué se despliega

- Siete APIs y el frontend, cada uno con su imagen, `Deployment` y `Service` en su propio archivo `k8s/<componente>.yaml`.
- PostgreSQL y Mailpit tienen sus archivos auxiliares `k8s/postgres.yaml` y `k8s/mailpit.yaml`. `k8s/kustomization.yaml` reúne los diez archivos para aplicarlos juntos.
- Las APIs, PostgreSQL y Mailpit usan `ClusterIP`: solo se comunican dentro del clúster.
- La web usa `NodePort` 30080, mapeado por kind a `127.0.0.1:5173`. Es el único puerto publicado al equipo anfitrión. En un clúster de nube se podría sustituir por `LoadBalancer` y una IP externa.
- PostgreSQL usa un `StatefulSet` y seis bases y usuarios separados. Los archivos de PostgreSQL y los PDF de tickets se conservan en `.local/k8s/data/`, fuera de Git.
- Las variables privadas se toman de los `.env` locales y se crean como `Secret` de Kubernetes. No se incluyen credenciales en los manifiestos ni en GitHub.

## Requisitos

Docker activo, Python 3, [kind](https://kind.sigs.k8s.io/docs/user/quick-start/) y [kubectl](https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/). La configuración de cada componente debe existir como `client/.env` y `server/*/.env` en esta copia o en otra raíz local. Los archivos `.env.example` indican las claves necesarias.

En el equipo donde se preparó esta práctica, `kind` y `kubectl` también están en `.local/k8s/bin/`; el script los busca ahí si no están en `PATH`.

## Construir, iniciar y comprobar

Desde la raíz del repositorio, usando la carpeta que contiene los `.env` ya configurados:

```bash
python3 scripts/k8s-local.py up --env-root /home/jorge/Proyectos/mod3
python3 scripts/k8s-local.py status
```

El primer comando crea el clúster `entradasya-local`, construye las ocho imágenes, las carga en kind, crea los `Secret` y aplica los manifiestos con `kubectl apply -k k8s`. Espera a que PostgreSQL, Mailpit y las ocho aplicaciones estén listas. La web queda en [http://127.0.0.1:5173](http://127.0.0.1:5173). El clúster usa el contexto `kind-entradasya-local` y el namespace `entradasya` para no aplicar los manifiestos por accidente a otro clúster.

Para revisar los recursos directamente:

```bash
kubectl --context kind-entradasya-local -n entradasya get pods,services
kubectl --context kind-entradasya-local -n entradasya get deployments,statefulsets
kubectl --context kind-entradasya-local -n entradasya logs deployment/orders
```

Si `kubectl` no está en `PATH`, usa `.local/k8s/bin/kubectl` en esos comandos.

El correo de demostración queda dentro del clúster. Para abrir Mailpit temporalmente en el equipo:

```bash
kubectl --context kind-entradasya-local -n entradasya port-forward service/mailpit 8025:8025
```

Después, abre [http://127.0.0.1:8025](http://127.0.0.1:8025). El pago sigue siendo simulado (`4242` aprueba, `0000` rechaza).

## Actualizar y conservar datos

Al cambiar el código, vuelve a ejecutar `up` para reconstruir y cargar las imágenes. Los datos de PostgreSQL y los PDF permanecen en `.local/k8s/data/` incluso si se recrea el clúster, siempre que se conserve esa carpeta y la contraseña de administrador guardada en `.local/k8s/postgres-admin-password`.

`--skip-build` solo sirve cuando las imágenes `entradasya/*:k8s-local` ya están cargadas en el mismo clúster. No se debe subir `.local/` ni copiar sus secretos a otro equipo.

Esta configuración usa un único nodo local y una réplica por componente; no demuestra alta disponibilidad. La grabación y la presentación del equipo mencionadas en clase son entregables académicos que deben realizar los integrantes.
