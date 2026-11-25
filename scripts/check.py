#!/usr/bin/env python3
"""Meaningful checks for all service implementations, using their own local databases."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
jobs = []
for service in ("auth", "notifications"):
    jobs.append((service, ROOT / "server" / service, [["npm", "run", "build"], ["npm", "test"]]))
for service in ("payments", "checkin"):
    jobs.append((service, ROOT / "server" / service, [["go", "test", "-race", "./..."], ["go", "vet", "./..."]]))
for service in ("events", "tickets"):
    folder = ROOT / "server" / service
    jobs.append((service, folder, [[str(folder / ".venv/bin/python"), "-m", "pip", "install", "-r", "requirements-dev.txt"],
                                 [str(folder / ".venv/bin/python"), "-m", "pytest", "-q"]]))
jobs.append(("orders", ROOT / "server/orders", [["dotnet", "build", "-c", "Release", "--no-restore"]]))
jobs.append(("web", ROOT / "client", [["npm", "run", "build"]]))


def check(job):
    name, folder, commands = job
    for command in commands:
        result = subprocess.run(command, cwd=folder, text=True, capture_output=True)
        if result.returncode:
            return name, False, result.stdout + result.stderr
    return name, True, result.stdout + result.stderr


with ThreadPoolExecutor(max_workers=3) as pool:
    results = list(pool.map(check, jobs))
for name, passed, output in results:
    print(f"\n{name}: {'OK' if passed else 'FALLO'}\n{output}", flush=True)
raise SystemExit(0 if all(passed for _, passed, _ in results) else 1)
