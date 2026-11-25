#!/usr/bin/env python3
"""Start, stop and inspect only processes owned by this local checkout."""
import argparse
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / ".local"
NAMES = ["auth", "events", "payments", "tickets", "notifications", "checkin", "orders", "web"]


def env_file(path):
    values = {}
    if path.exists():
        for line in path.read_text().splitlines():
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key] = value.strip().strip('"')
    return values


def definition(name):
    directory = ROOT / ("client" if name == "web" else "server/" + name)
    env = env_file(directory / ".env")
    port = int(env.get("DEV_PORT", "5173")) if name == "web" else int(env["PORT"])
    host = env.get("DEV_HOST", "127.0.0.1") if name == "web" else env.get("HOST", "127.0.0.1")
    if name == "web":
        command = ["npm", "run", "dev", "--", "--host", host, "--port", str(port), "--strictPort"]
    elif name in ("auth", "notifications"):
        command = ["node", "dist/main.js"]
    elif name in ("events", "tickets"):
        command = [str(directory / ".venv/bin/python"), "-m", "uvicorn", "app.main:app", "--host", host, "--port", str(port)]
    elif name in ("payments", "checkin"):
        command = [str(directory / "bin" / name)]
    else:
        command = ["dotnet", str(directory / "bin/Release/net10.0/EntradasYa.Orders.dll")]
    health = f"http://{host}:{port}" + ("/" if name == "web" else "/health")
    return directory, command, health


def identity(pid):
    try:
        stat = Path(f"/proc/{pid}/stat").read_text().split(") ", 1)[1].split()
        if stat[0] == "Z":
            return None
        return stat[19]  # /proc field22: process start ticks, independent of PID reuse.
    except (FileNotFoundError, ProcessLookupError):
        return None


def owned(name):
    path = STATE / "run" / (name + ".json")
    if not path.exists():
        return None
    data = json.loads(path.read_text())
    return data if data.get("identity") is not None and identity(data["pid"]) == data["identity"] else None


def healthy(url):
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            return response.status == 200
    except Exception:
        return False


def start(name):
    directory, command, health = definition(name)
    if owned(name):
        if not healthy(health):
            raise RuntimeError(f"{name}: proceso iniciado sin salud. Revisá logs o ejecutá restart {name}.")
        print(f"{name}: ya está iniciado (listo)", flush=True)
        return
    if healthy(health):
        raise RuntimeError(f"{name}: puerto ocupado por un proceso que este script no inició. No se modificó.")
    for path in [STATE / "run", STATE / "logs"]:
        path.mkdir(parents=True, exist_ok=True)
    environment = os.environ.copy()
    environment.update({"DOTNET_ROOT": str(Path.home() / ".dotnet"), "DOTNET_NOLOGO": "1", "PYTHONUNBUFFERED": "1"})
    log = STATE / "logs" / (name + ".log")
    with log.open("ab") as output:
        process = subprocess.Popen(command, cwd=directory, env=environment, stdin=subprocess.DEVNULL,
                                   stdout=output, stderr=subprocess.STDOUT, start_new_session=True)
    (STATE / "run" / (name + ".json")).write_text(json.dumps({"pid": process.pid, "identity": identity(process.pid), "command": command}))
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError(f"{name}: terminó al iniciar. Revisá {log}")
        if healthy(health):
            print(f"{name}: listo en {health}", flush=True)
            return
        time.sleep(.25)
    raise RuntimeError(f"{name}: no respondió a tiempo. Revisá {log}")


def stop(name):
    data = owned(name)
    if data:
        os.killpg(data["pid"], signal.SIGTERM)
        for _ in range(40):
            if identity(data["pid"]) is None:
                break
            time.sleep(.1)
        if identity(data["pid"]) == data["identity"]:
            os.killpg(data["pid"], signal.SIGKILL)
        print(f"{name}: detenido", flush=True)
    path = STATE / "run" / (name + ".json")
    path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["start", "stop", "restart", "status", "logs"])
    parser.add_argument("services", nargs="*", choices=NAMES)
    args = parser.parse_args()
    names = args.services or NAMES
    if args.action in ("stop", "restart"):
        for name in reversed(names):
            stop(name)
    if args.action in ("start", "restart"):
        if not args.services:
            subprocess.run(["systemctl", "--user", "start", "mailpit.service"], check=False)
        for name in names:
            start(name)
    elif args.action == "status":
        for name in names:
            _, _, health = definition(name)
            print(f"{name:14} {'OK' if healthy(health) else 'DETENIDO/NO LISTO':20} {health}")
    elif args.action == "logs":
        for name in names:
            path = STATE / "logs" / (name + ".log")
            print(f"--- {name} ---")
            print("\n".join(path.read_text(errors="replace").splitlines()[-35:]) if path.exists() else "Sin logs.")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, KeyError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
