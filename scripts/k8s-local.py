#!/usr/bin/env python3
"""Construye y despliega EntradasYa en un clúster kind, sin publicar secretos."""

import argparse
import json
import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / '.local' / 'k8s'
CLUSTER = 'entradasya-local'
CONTEXT = f'kind-{CLUSTER}'
NAMESPACE = 'entradasya'
PORTS = {'auth': 8001, 'events': 8002, 'orders': 8003, 'payments': 8004,
         'tickets': 8005, 'notifications': 8006, 'checkin': 8007, 'client': 5173}
DATABASES = ('auth', 'events', 'orders', 'payments', 'tickets', 'checkin')
DEPENDENCIES = {'client': ('auth', 'events', 'orders', 'tickets', 'checkin'),
                'orders': ('events', 'payments', 'tickets', 'notifications'),
                'checkin': ('tickets',)}


def run(*command, input_data=None, capture=False):
    return subprocess.run(command, input=input_data, text=True, check=True,
                          stdout=subprocess.PIPE if capture else None)


def binary(name):
    path = shutil.which(name) or str(STATE / 'bin' / name)
    if not Path(path).is_file():
        path = None
    if not path:
        raise RuntimeError(f'Falta {name} en PATH. Consulta docs/KUBERNETES-LOCAL.md.')
    return path


def kubectl(*args, input_data=None, capture=False):
    return run(binary('kubectl'), '--context', CONTEXT, *args,
               input_data=input_data, capture=capture)


def read_env(path):
    if not path.is_file():
        raise RuntimeError(f'Falta {path}. Indica --env-root con los .env locales existentes.')
    result = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        key, sep, value = line.partition('=')
        if not sep or not key.isidentifier():
            raise RuntimeError(f'Línea inválida en {path}: clave de entorno incorrecta')
        result[key] = value.strip().strip('"').strip("'")
    return result


def source_config(env_root):
    configs = {}
    passwords = {}
    jwt_values = set()
    service_keys = set()
    for component in PORTS:
        folder = env_root / ('client' if component == 'client' else f'server/{component}')
        env = read_env(folder / '.env')
        env['HOST' if component != 'client' else 'DEV_HOST'] = '0.0.0.0'
        env['PORT' if component != 'client' else 'DEV_PORT'] = str(PORTS[component])
        for dependency in DEPENDENCIES.get(component, ()):
            env[f'{dependency.upper()}_URL'] = f'http://{dependency}:{PORTS[dependency]}'
        if component in DATABASES:
            original = urlsplit(env['DATABASE_URL'])
            expected = f'entradasya_{component}'
            if (original.scheme not in ('postgres', 'postgresql') or
                    original.hostname not in ('localhost', '127.0.0.1') or
                    unquote(original.username or '') != expected or
                    original.path != f'/{component}_db' or not original.password):
                raise RuntimeError(f'DATABASE_URL local inválida en {component}')
            passwords[f'DB_PASSWORD_{component.upper()}'] = unquote(original.password)
            env['DATABASE_URL'] = urlunsplit((original.scheme,
                f'{original.username}:{original.password}@postgres:5432',
                original.path, '', ''))
        if component == 'notifications':
            env.update(SMTP_HOST='mailpit', SMTP_PORT='1025', SMTP_SECURE='false',
                       SMTP_USER='', SMTP_PASS='')
        if component == 'tickets':
            env['TICKETS_DIR'] = '/data/tickets'
        if component in ('orders', 'notifications'):
            env['WEB_URL'] = 'http://127.0.0.1:5173'
        if component == 'client':
            env['VITE_API_BASE_URL'] = ''
        if 'JWT_SECRET' in env:
            jwt_values.add(env['JWT_SECRET'])
        if 'SERVICE_KEY' in env:
            service_keys.add(env['SERVICE_KEY'])
        configs[component] = env
    if len(jwt_values) != 1 or len(service_keys) != 1:
        raise RuntimeError('Los JWT_SECRET o SERVICE_KEY de los servicios no coinciden.')
    return configs, passwords


def secret_resource(name, data):
    # stringData via stdin evita poner contraseñas en argv, archivos versionados o logs.
    resource = {'apiVersion': 'v1', 'kind': 'Secret',
                'metadata': {'name': name, 'namespace': NAMESPACE},
                'type': 'Opaque', 'stringData': data}
    kubectl('apply', '-f', '-', input_data=json.dumps(resource))


def create_cluster():
    kind = binary('kind')
    clusters = run(kind, 'get', 'clusters', capture=True).stdout.splitlines()
    if CLUSTER in clusters:
        return
    data_dir = STATE / 'data'
    data_dir.mkdir(parents=True, exist_ok=True)
    config = {'kind': 'Cluster', 'apiVersion': 'kind.x-k8s.io/v1alpha4',
              'name': CLUSTER, 'nodes': [{'role': 'control-plane',
                 'extraMounts': [{'hostPath': str(data_dir.resolve()),
                                  'containerPath': '/var/local/entradasya'}],
                 'extraPortMappings': [{'containerPort': 30080, 'hostPort': 5173,
                                        'listenAddress': '127.0.0.1', 'protocol': 'TCP'}]}]}
    config_path = STATE / 'kind.json'
    config_path.write_text(json.dumps(config))
    print('Creando clúster Kubernetes local...', flush=True)
    run(kind, 'create', 'cluster', '--name', CLUSTER, '--config', str(config_path),
        '--wait', '5m')


def setup_namespace():
    resource = {'apiVersion': 'v1', 'kind': 'Namespace', 'metadata': {'name': NAMESPACE}}
    kubectl('apply', '-f', '-', input_data=json.dumps(resource))


def setup_secrets(env_root):
    configs, passwords = source_config(env_root)
    password_file = STATE / 'postgres-admin-password'
    if password_file.exists():
        postgres_password = password_file.read_text().strip()
    else:
        postgres_password = secrets.token_urlsafe(32)
        password_file.write_text(postgres_password + '\n')
        password_file.chmod(0o600)
    secret_resource('postgres-credentials', {'POSTGRES_USER': 'postgres',
        'POSTGRES_PASSWORD': postgres_password, 'POSTGRES_DB': 'postgres', **passwords})
    for name, env in configs.items():
        secret_resource(f'{name}-config', env)


def build_images():
    for name in PORTS:
        folder = ROOT / ('client' if name == 'client' else f'server/{name}')
        image = f'entradasya/{name}:k8s-local'
        print(f'Construyendo {image}...', flush=True)
        run(binary('docker'), 'build', '-t', image, str(folder))
        run(binary('kind'), 'load', 'docker-image', image, '--name', CLUSTER)


def up(env_root, skip_build):
    STATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    # Verificar configuración antes de crear recursos.
    source_config(env_root)
    create_cluster()
    setup_namespace()
    setup_secrets(env_root)
    if not skip_build:
        build_images()
    kubectl('apply', '-k', str(ROOT / 'k8s'))
    for workload in ('statefulset/postgres', 'deployment/mailpit'):
        kubectl('-n', NAMESPACE, 'rollout', 'status', workload, '--timeout=5m')
    for name in PORTS:
        kubectl('-n', NAMESPACE, 'rollout', 'status', f'deployment/{name}', '--timeout=5m')
    status()
    print('Web local: http://127.0.0.1:5173', flush=True)


def status():
    kubectl('-n', NAMESPACE, 'get', 'pods,services', '-o', 'wide')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('up', 'status'))
    parser.add_argument('--env-root', type=Path, default=ROOT,
                        help='Raíz que contiene client/.env y server/*/.env')
    parser.add_argument('--skip-build', action='store_true',
                        help='Usar imágenes ya cargadas en kind')
    args = parser.parse_args()
    try:
        if args.action == 'up':
            up(args.env_root.resolve(), args.skip_build)
        else:
            status()
    except (RuntimeError, subprocess.CalledProcessError) as exc:
        print(f'Error: {exc}', file=sys.stderr)
        raise SystemExit(1)


if __name__ == '__main__':
    main()
