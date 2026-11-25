#!/usr/bin/env python3
"""Install dependencies and build every local application (does not install system runtimes)."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def run(path, *command):
    print(f"Preparando {path.name}: {' '.join(command)}", flush=True)
    subprocess.run(command, cwd=path, check=True)


for name in ["auth", "notifications"]:
    folder = ROOT / "server" / name
    run(folder, "npm", "ci")
    run(folder, "npm", "run", "build")
for name in ["events", "tickets"]:
    folder = ROOT / "server" / name
    if not (folder / ".venv/bin/python").exists():
        run(folder, "python3", "-m", "venv", ".venv")
    run(folder, str(folder / ".venv/bin/python"), "-m", "pip", "install", "-r", "requirements.txt")
for name in ["payments", "checkin"]:
    folder = ROOT / "server" / name
    (folder / "bin").mkdir(exist_ok=True)
    run(folder, "go", "mod", "download")
    run(folder, "go", "build", "-o", "bin/" + name, "./cmd/server")
run(ROOT / "server/orders", "dotnet", "restore", "--locked-mode")
run(ROOT / "server/orders", "dotnet", "build", "-c", "Release", "--no-restore")
run(ROOT / "client", "npm", "ci")
run(ROOT / "client", "npm", "run", "build")
print("Instalación y builds completados.")
