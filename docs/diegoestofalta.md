# Diego: lo que tenemos y lo que falta

Estado al **19/12/2026**. Este archivo es una lista de trabajo para EntradasYa basada en la [explicación de la clase](LO_QUE_EL_INGENIERO_PIDE.md). Distingue la preparación **local** de la entrega **en la nube** que describió el ingeniero. No registra como superada una prueba que todavía no se hizo.

## 1. Lo que ya tenemos

| Parte | Estado verificable |
| --- | --- |
| Aplicación | Frontend React/Vite y siete APIs independientes: auth, events, orders, payments, tickets, notifications y checkin. El README explica tecnologías, puertos y datos de cada uno. |
| Contenedores | Cada uno de los ocho componentes tiene Dockerfile y `.env.example`. Los `.env` reales son privados y no están en Git. |
| Kubernetes por aplicación | `k8s/auth.yaml`, `events.yaml`, `orders.yaml`, `payments.yaml`, `tickets.yaml`, `notifications.yaml`, `checkin.yaml` y `client.yaml` contienen cada uno un `Deployment` y un `Service`. Las ocho aplicaciones tienen sondas de preparación y vida. |
| Datos y correo local | `k8s/postgres.yaml` contiene `StatefulSet`, `Service` y creación inicial de seis bases/usuarios. `k8s/mailpit.yaml` contiene los recursos para SMTP de prueba. |
| Red | Las siete APIs, PostgreSQL y Mailpit tienen `ClusterIP`. El frontend usa `NodePort` 30080, dirigido por kind a `127.0.0.1:5173`; no hay IP pública. El proxy del frontend dirige `/api/...` a los servicios internos. |
| Aplicación conjunta | `k8s/kustomization.yaml` lista los diez YAML. `kubectl kustomize k8s` genera 21 recursos en el namespace `entradasya`, sin incluir credenciales. |
| Automatización local | `scripts/k8s-local.py` prepara un clúster kind, lee los `.env` privados, crea `Secret`, construye y carga las ocho imágenes locales y aplica los YAML. `docs/KUBERNETES-LOCAL.md` explica su uso. |
| Comprobación realizada | Sintaxis Python, renderizado de Kustomize, cantidad y namespace de recursos, presencia de ocho Dockerfile y ocho `.env.example`, y revisión de Git sin secretos locales. |

## 2. Lo que aún falta comprobar en esta computadora

- [ ] **Completar el arranque de todos los componentes en kind.** Se preparó el clúster local, pero la construcción y el despliegue integral se detuvieron antes de confirmar que los diez workloads estén listos. No asumir que están funcionando.
- [ ] **Revisar los errores de pods o imágenes que aparezcan.** Ajustar YAML o código solo si un fallo concreto lo requiere.
- [ ] **Comprobar el acceso a la web local** en `http://127.0.0.1:5173` y que el proxy del frontend alcance a las APIs. Esto no se ha declarado aprobado.
- [ ] **Decidir con el equipo si hará la prueba funcional completa** de compra, pago simulado, PDF, correo y QR sobre kind. Esa prueba se omitió por pedido de Jorge; las pruebas de la aplicación nativa registradas en `docs/VALIDACION.md` no prueban este despliegue nuevo.
- [ ] **Conservar evidencia local** de `kubectl get pods,services`, logs relevantes y capturas de la web cuando el despliegue funcione.

### Pasos para la verificación local, cuando el equipo decida hacerla

1. Iniciar Docker. Confirmar que `kind` y `kubectl` estén disponibles. En esta computadora el script también los busca en `.local/k8s/bin/`.
2. Tener un `.env` real para `client` y cada `server/*` en una raíz local. Usar `.env.example` como guía; no copiar credenciales reales al repositorio.
3. Desde la raíz del proyecto, ejecutar:

   ```bash
   python3 scripts/k8s-local.py up --env-root /home/jorge/Proyectos/mod3
   python3 scripts/k8s-local.py status
   ```

4. Si un componente no está listo, revisar su descripción y logs, cambiando el nombre según el caso:

   ```bash
   kubectl --context kind-entradasya-local -n entradasya get pods,services
   kubectl --context kind-entradasya-local -n entradasya describe deployment/orders
   kubectl --context kind-entradasya-local -n entradasya logs deployment/orders
   ```

5. Abrir la web local y registrar el resultado. Las instrucciones ampliadas están en [KUBERNETES-LOCAL.md](KUBERNETES-LOCAL.md).

## 3. Lo que falta para la entrega en la nube descrita en clase

Esto es **trabajo futuro**. El usuario pidió preparar código local primero; este repositorio aún no tiene un despliegue público en Azure, AWS o Google Cloud.

1. **Elegir proveedor, cuenta, región y recursos** con el equipo. Confirmar los límites de la cuenta y preparar el clúster Kubernetes en Azure, AWS o Google Cloud. Guardar el contexto correcto de `kubectl` antes de aplicar nada.
2. **Publicar las ocho imágenes** en un registro accesible desde los nodos de ese clúster. Actualizar las referencias `image:` de los ocho `Deployment` a versiones publicadas; el flujo `kind load docker-image` sirve solo para kind local.
3. **Adaptar configuración y secretos** a la nube. Crear los valores reales mediante un mecanismo privado de secretos; no subir `.env`, archivos de secretos ni contraseñas a GitHub. Revisar URLs internas, hostnames y origen público del frontend.
4. **Sustituir el almacenamiento ligado a esta computadora.** `hostPath` en PostgreSQL y tickets apunta al nodo kind local. En nube se debe preparar almacenamiento persistente apropiado y verificar que sobreviva a reinicios o sustitución de pods. Definir también cómo se respaldan las bases y PDF.
5. **Definir la salida pública del frontend.** En el ejemplo del ingeniero se usa `LoadBalancer` (puerto 80) y el resto queda interno con `ClusterIP`. Nuestro `NodePort` a `127.0.0.1` es solamente local; habrá que cambiarlo o configurar una entrada equivalente para el proveedor elegido.
6. **Aplicar y revisar el despliegue real.** Usar `kubectl` con el contexto del clúster correcto, crear namespace y secretos, aplicar manifiestos adaptados y comprobar `rollout status`, pods, servicios, eventos y logs. Verificar que las URLs internas y el acceso externo funcionen.
7. **Demostrar la aplicación en ese entorno.** Abrir el frontend publicado y enseñar un recorrido acordado por el equipo. Registrar pruebas y capturas reales; no presentar la validación local antigua como si fuera validación en la nube.
8. **Preparar la entrega académica.** Grabar la presentación con los integrantes, incluir la explicación del clúster y de los servicios, y entregar al líder la lista de integrantes y el enlace del video para subirlos donde indique el docente. Confirmar en la plataforma la fecha y el formato de entrega.

## 4. Qué mostrar y qué decir en la presentación

- Mostrar los YAML de una API y del frontend: imagen, etiquetas/selector, puerto, sondas, recursos y tipo de `Service`.
- Explicar que PostgreSQL necesita estado persistente; las APIs no se exponen directamente al público.
- Mostrar `kubectl get pods,services` y señalar cuáles tienen dirección interna y cuál recibe la visita del navegador.
- Abrir el frontend y demostrar el flujo que el equipo haya verificado.
- Decir con precisión: **«El código y los manifiestos locales están preparados; la verificación integral y el clúster en la nube son pasos pendientes hasta que se ejecuten y se documenten»**. Actualizar esta frase cuando haya evidencia de esos pasos.

## 5. Cuidado con los archivos privados

Se pueden subir código, Dockerfile, `.env.example`, YAML sin contraseñas y documentos. No subir `.env` reales, `.local/`, datos de PostgreSQL, PDF generados ni un `Secret` exportado desde el clúster.
