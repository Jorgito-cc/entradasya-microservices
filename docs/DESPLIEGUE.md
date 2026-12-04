# Ejecución y pipeline local Ubuntu

Esta guía cubre el arranque nativo en Ubuntu. Para Windows con Docker Desktop, consulta [Docker local](DOCKER-LOCAL.md). El pipeline de Ubuntu valida los ocho componentes y reinicia únicamente sus propios procesos:

```bash
python3 scripts/pipeline.py --acceptance
```

Para reinstalar paquetes según los lockfiles antes de validar, agregar `--install`. Los `.env` permanecen fuera de Git y no se reemplazan al ejecutar el pipeline. Las migraciones de arranque conservan los datos y el seed no sobreescribe eventos editados ni usuarios existentes.

Agregar `--browser` para ejecutar también los recorridos de interfaz con Playwright y Chromium. Las opciones se pueden combinar: `python3 scripts/pipeline.py --install --acceptance --browser`.

El repositorio del proyecto es [Jorgito-cc/entradasya-microservices](https://github.com/Jorgito-cc/entradasya-microservices). Un pipeline de actualización remota también necesita un runner Ubuntu configurado con los runtimes y las seis bases, y un mecanismo de entrega de los `.env`. El runner y el despliegue no están conectados en esta etapa. Cuando existan, configurar en la rama principal los pasos: checkout, restaurar configuración privada del runner, `python3 scripts/pipeline.py --install --acceptance` y conservar logs si falla. No ejecutar pruebas que detienen servicios durante una demo o en producción.

La salida del pipeline es no cero si cualquier instalación, build o prueba falla. No se debe actualizar un servidor si falla la validación. Para cambios futuros de esquema con migraciones destructivas, agregar copias de seguridad y revisión específica antes de desplegar.

Mailpit es un servicio de usuario independiente:

```bash
systemctl --user status mailpit
systemctl --user restart mailpit
```

PostgreSQL es el servicio del sistema existente; los scripts del proyecto no lo detienen ni cambian su configuración global.
