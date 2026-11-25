#!/usr/bin/env python3
"""Create only EntradasYa local databases and environment files; safe to repeat."""
import argparse
import getpass
import os
from pathlib import Path
import secrets
import subprocess
from urllib.parse import quote, unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
SERVICES = ("auth", "events", "orders", "payments", "tickets", "notifications", "checkin")


def read_env(path):
    values = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if line.strip() and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value.strip().strip('"')
    return values


def write_private(path, content):
    # A repeat setup must not restart development servers through an unchanged .env.
    if not path.exists() or path.read_text() != content:
        path.write_text(content)
    path.chmod(0o600)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provision", action="store_true", help="Create PostgreSQL databases using PGPASSWORD or prompt")
    args = parser.parse_args()
    shared = read_env(ROOT / "server/auth/.env")
    jwt = shared.get("JWT_SECRET") or secrets.token_urlsafe(48)
    service_key = shared.get("SERVICE_KEY") or secrets.token_urlsafe(48)
    admin_env = os.environ.copy()
    if args.provision and not admin_env.get("PGPASSWORD"):
        admin_env["PGPASSWORD"] = getpass.getpass("Contraseña del usuario postgres local: ")
    admin_env["PGCONNECT_TIMEOUT"] = "5"

    def sql(query):
        result = subprocess.run(
            ["psql", "-X", "-h", "127.0.0.1", "-p", "5432", "-U", "postgres", "-d", "postgres", "-w", "-v", "ON_ERROR_STOP=1", "-t", "-A"],
            input=query, text=True, capture_output=True, env=admin_env, timeout=20,
        )
        if result.returncode:
            # Never echo query because CREATE ROLE includes the database password.
            raise RuntimeError("PostgreSQL rechazó la operación: " + result.stderr.strip())
        return result.stdout.strip()

    for index, name in enumerate(SERVICES, 1):
        folder = ROOT / "server" / name
        folder.mkdir(parents=True, exist_ok=True)
        target = folder / ".env"
        values = read_env(target)
        defaults = {"HOST": "127.0.0.1", "PORT": str(8000 + index), "JWT_SECRET": jwt,
                    "JWT_ISSUER": "entradasya", "JWT_AUDIENCE": "entradasya", "SERVICE_KEY": service_key,
                    "HTTP_TIMEOUT_SECONDS": "10", "WEB_URL": "http://127.0.0.1:5173"}
        if name != "notifications":
            db_name, role = name + "_db", "entradasya_" + name
            password = secrets.token_urlsafe(32)
            if "DATABASE_URL" in values:
                existing = urlparse(values["DATABASE_URL"])
                if (existing.scheme not in ("postgres", "postgresql") or existing.hostname != "127.0.0.1"
                        or existing.username != role or existing.path != "/" + db_name or not existing.password):
                    raise RuntimeError(f"DATABASE_URL de {name} no coincide con la base y usuario local previstos.")
                password = unquote(existing.password)
            defaults["DATABASE_URL"] = f"postgresql://{role}:{quote(password)}@127.0.0.1:5432/{db_name}"
            if args.provision:
                if not sql(f"SELECT 1 FROM pg_roles WHERE rolname='{role}';"):
                    sql(f"CREATE ROLE {role} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '{password}';")
                elif "DATABASE_URL" not in values:
                    raise RuntimeError(f"El rol {role} ya existe pero falta .env: no se cambió su contraseña.")
                owner = sql(f"SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname='{db_name}';")
                if owner and owner != role:
                    raise RuntimeError(f"{db_name} pertenece a otro usuario; no se modificó.")
                if not owner:
                    sql(f"CREATE DATABASE {db_name} OWNER {role};")
                sql(f"REVOKE CONNECT ON DATABASE {db_name} FROM PUBLIC; GRANT CONNECT ON DATABASE {db_name} TO {role};")
                print(f"Base lista: {db_name} (usuario exclusivo {role})")
        if name == "orders":
            defaults.update({"EVENTS_URL": "http://127.0.0.1:8002", "PAYMENTS_URL": "http://127.0.0.1:8004",
                             "TICKETS_URL": "http://127.0.0.1:8005", "NOTIFICATIONS_URL": "http://127.0.0.1:8006"})
        if name == "tickets":
            defaults["TICKETS_DIR"] = str(folder / "storage")
        if name == "checkin":
            defaults["TICKETS_URL"] = "http://127.0.0.1:8005"
        if name == "notifications":
            defaults.update({"SMTP_HOST": "127.0.0.1", "SMTP_PORT": "1025", "SMTP_SECURE": "false",
                             "SMTP_FROM": "EntradasYa <entradas@entradasya.test>", "SMTP_USER": "", "SMTP_PASS": ""})
        values = defaults | values
        write_private(target, "# Desarrollo local. No subir este archivo a Git.\n" + "".join(f"{key}={value}\n" for key, value in values.items()))
    client_env = ROOT / "client/.env"
    client_defaults = {"VITE_API_BASE_URL": "", "DEV_HOST": "127.0.0.1", "DEV_PORT": "5173",
                       "AUTH_URL": "http://127.0.0.1:8001", "EVENTS_URL": "http://127.0.0.1:8002",
                       "ORDERS_URL": "http://127.0.0.1:8003", "TICKETS_URL": "http://127.0.0.1:8005",
                       "CHECKIN_URL": "http://127.0.0.1:8007"}
    client_values = client_defaults | read_env(client_env)
    client_values.pop("VITE_API_BASE", None) # Replaced by VITE_API_BASE_URL in the HTTP adapter.
    write_private(client_env, "".join(f"{key}={value}\n" for key, value in client_values.items()))
    print("Configuración creada. Los secretos no se muestran ni se incluyen en Git.")


if __name__ == "__main__":
    main()
