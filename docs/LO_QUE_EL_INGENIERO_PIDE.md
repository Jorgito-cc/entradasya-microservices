# Lo que pide el ingeniero para el proyecto final

## Fuente y alcance de esta explicación

Esta guía resume la clase grabada el **18/12/2026**, principalmente `2026-12-18 17-30-36.mp4` (aprox. 31 min). El clip `2026-12-18 17-29-43.mp4` introduce el tema. Los minutos de abajo son aproximados y sirven para localizar cada explicación en la grabación. La transcripción automática puede confundir nombres, por lo que aquí se explican las ideas técnicas y se distingue la **consigna de clase** de nuestras **decisiones para EntradasYa**.

## Qué mostró en clase, en orden

| Minuto aproximado | Explicación o demostración |
| --- | --- |
| 00:00–05:00 | Abre Azure Kubernetes Service y muestra cómo aprovisionar un clúster, elegir nombre, región, plan y nodos. Dice que también se puede crear con infraestructura como código. Menciona alternativas equivalentes en AWS y Google Cloud; Azure es el proveedor de su demostración. |
| 05:00–09:40 | Explica que las aplicaciones se despliegan mediante controladores como `Deployment`, que crean y mantienen pods. Para componentes con estado muestra `StatefulSet` y volumen persistente. Señala la imagen, los puertos, las variables de entorno, los recursos y las sondas de inicio/vida/preparación. Añade un `Service` porque crear pods por sí solo no les da una dirección estable para comunicarse. |
| 09:40–13:45 | Repite el patrón de `Deployment` + `Service` para sus servicios de ejemplo y para el frontend. Enseña que el selector del `Service` debe coincidir con las etiquetas de los pods. Las imágenes usadas por el clúster están publicadas en un registro de contenedores; el YAML no compila el código. |
| 13:45–20:00 | Compara `ClusterIP`, `NodePort` y `LoadBalancer`. En su arquitectura, servicios internos y datos usan `ClusterIP`; solamente el frontend queda accesible desde Internet. `NodePort` expone un puerto de nodo, mientras que `LoadBalancer` entrega una dirección externa en la nube. |
| 20:00–28:10 | Se conecta al clúster de Azure desde la terminal, aplica los manifiestos con `kubectl apply`, consulta pods y servicios, verifica que el frontend tenga acceso externo y abre la aplicación en el navegador. |
| 28:10–29:35 | Relaciona el ejemplo con el proyecto final: cada equipo debe hacer lo mismo **con sus propios microservicios**, configurar los archivos de despliegue de Kubernetes, aprovisionar un clúster en Azure, AWS o Google Cloud y crear los servicios necesarios. El tipo de `Service` depende de si cada componente necesita acceso externo. |
| 29:35–30:05 | Pide una grabación de la presentación con todo el equipo. El líder entrega la lista de integrantes y el enlace del video, siguiendo la modalidad del módulo anterior. Al final comenta que publicará el ejemplo y habilitará la entrega en la plataforma. |

### Cómo leer los archivos YAML del ejemplo

- `Deployment` indica cuántas réplicas de una aplicación se desean y describe el pod que Kubernetes debe mantener. Dentro de la plantilla del pod se declaran etiquetas, contenedores, imagen, puertos, variables y recursos. En el video el ingeniero muestra estos campos alrededor de 05:15–08:55 y repite el patrón para las aplicaciones alrededor de 09:45–13:25.
- Las sondas (`startupProbe`, `readinessProbe`, `livenessProbe`, según lo que necesite cada aplicación) ayudan a saber cuándo terminó de iniciar, cuándo puede recibir tráfico y cuándo debe reiniciarse. Se explican como parte de la plantilla; **no** son un `Service`.
- `Service` da una dirección estable a los pods. Su `selector` debe encontrar las mismas etiquetas que declara la plantilla del `Deployment`; si no coinciden, el servicio no tendrá destinos aunque el pod exista. El ingeniero lo señala alrededor de 11:20–12:20.
- `StatefulSet` se usa para un componente que necesita conservar estado y asociarse a almacenamiento. En clase lo ilustra con RabbitMQ alrededor de 06:05–08:05. En EntradasYa aplicamos el mismo concepto a PostgreSQL; no usamos RabbitMQ.
- `ClusterIP` sirve para la comunicación interna. `NodePort` expone un puerto concreto del nodo. `LoadBalancer` es la alternativa mostrada para dar al frontend una dirección externa desde el proveedor de nube; sus diferencias se explican alrededor de 13:45–21:40.

### Secuencia práctica que demostró

1. Crear o seleccionar un clúster Kubernetes en el proveedor. En Azure abrió el asistente de AKS, eligió los parámetros del clúster y mostró que los nodos y la capacidad dependen del plan disponible.
2. Usar la opción **Conectar** del proveedor para autenticar la terminal y obtener el contexto de ese clúster. Consultar los nodos con `kubectl` antes de desplegar.
3. Aplicar los manifiestos con `kubectl apply -f <archivo-o-directorio>`; el ejemplo crea el componente con estado, los `Deployment` y los `Service`.
4. Consultar los pods y servicios con `kubectl get pods` y `kubectl get services`, y contrastar los `ClusterIP` internos con el frontend público.
5. Abrir la dirección externa del frontend y mostrar que la aplicación responde. En su ejemplo recorre una interacción sencilla desde el navegador.

Estos pasos describen **la demostración**, no son comandos listos para ejecutar sin adaptar los archivos y el contexto de EntradasYa. En nuestro repositorio la agrupación local se aplica mediante `kubectl apply -k k8s` a través de `scripts/k8s-local.py`.

## Consigna aplicada a EntradasYa

1. **Partir de nuestra aplicación real.** Tenemos siete APIs (`auth`, `events`, `orders`, `payments`, `tickets`, `notifications`, `checkin`) y un frontend (`client`). No hay que sustituirlos por los servicios del ejemplo del profesor.
2. **Tener una imagen de contenedor por aplicación.** El clúster ejecuta imágenes ya construidas. Para un clúster en la nube, esas imágenes deben estar en un registro al que los nodos puedan acceder; las etiquetas del YAML deben apuntar a esas imágenes.
3. **Definir los recursos Kubernetes de cada componente.** Cada API y el frontend necesitan un `Deployment` con imagen, puerto, variables, recursos y etiquetas; y un `Service` con selector y puerto correctos. La base de datos necesita almacenamiento persistente. Los componentes auxiliares, como Mailpit en nuestra demostración, también requieren recursos propios si van dentro del clúster.
4. **Elegir la exposición según el flujo real.** En EntradasYa, el navegador entra por el frontend. Las APIs, PostgreSQL y Mailpit se comunican dentro del clúster mediante `ClusterIP`. En el ejemplo de nube del ingeniero, el frontend usa `LoadBalancer` para recibir una dirección externa. Nuestro `NodePort` mapeado a `localhost` es una adaptación **solo para kind local**, no equivale al acceso público de una nube.
5. **Aprovisionar y conectar un clúster en la nube** si se va a cumplir la entrega final tal como se explicó en clase. El proveedor puede ser Azure, AWS o Google Cloud; el video no obliga a elegir Azure. Después hay que aplicar los recursos y verificar pods, servicios y acceso al frontend.
6. **Mostrar evidencia del funcionamiento y entregar la presentación.** La demostración debería enseñar el despliegue, los servicios internos, la entrada por el frontend y un recorrido básico de la aplicación. El equipo graba la presentación; el líder entrega integrantes y enlace según indique la plataforma.

### Sobre «un YAML por microservicio»

El requisito funcional explicado en clase es que **cada microservicio tenga su despliegue y su servicio**. En la demostración los recursos pueden estar reunidos en un manifiesto; el profesor no dice que cada componente deba ocupar físicamente un archivo distinto. Para que el trabajo de nuestro equipo sea fácil de revisar, **nosotros sí dejamos un YAML por microservicio y otro para el frontend** en `k8s/`, con `Deployment` y `Service` en el mismo archivo. `k8s/kustomization.yaml` los reúne para aplicarlos juntos. PostgreSQL y Mailpit tienen archivos auxiliares.

### Lo que no afirmó la clase

- No fijó una cantidad exacta de réplicas, CPU o memoria para **nuestro** proyecto; esos valores deben justificarse y ajustarse al entorno.
- No exigió Azure específicamente: nombró Azure, AWS o Google Cloud.
- No dijo que todas las APIs deban publicarse en Internet; explicó lo contrario para su ejemplo y que la elección depende de cada arquitectura.
- No presentó un archivo de rúbrica detallada ni una fecha de entrega en este fragmento. La plataforma del curso sigue siendo la fuente para esos datos.

## Diferencia entre la consigna y el estado actual

El repositorio ya tiene el **código de despliegue local** para kind y los manifiestos por componente. Eso cubre la preparación de Kubernetes, pero **no completa todavía la entrega del ingeniero**: falta verificar el arranque integral, preparar las imágenes y almacenamiento para un proveedor de nube, aprovisionar allí el clúster, exponer y demostrar el frontend, grabar la presentación y entregar el enlace con la lista del equipo.

El inventario y los pasos concretos están en [diegoestofalta.md](diegoestofalta.md). La guía de ejecución local está en [KUBERNETES-LOCAL.md](KUBERNETES-LOCAL.md).
