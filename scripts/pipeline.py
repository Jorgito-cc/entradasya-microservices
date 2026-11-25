#!/usr/bin/env python3
"""Build, validate and run the local checkout. Suitable as an Ubuntu runner entrypoint."""
import argparse
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--install", action="store_true", help="Install dependencies from existing lockfiles first")
parser.add_argument("--acceptance", action="store_true", help="Run real purchase/recovery tests after startup")
parser.add_argument("--browser", action="store_true", help="Run Playwright interface tests (requires installed Chromium)")
args = parser.parse_args()
steps = (["install.py"] if args.install else []) + ["check.py", "local.py"]
for step in steps:
    command = [sys.executable, str(root / "scripts" / step)]
    if step == "local.py":
        command += ["restart"]
    subprocess.run(command, cwd=root, check=True)
if args.acceptance:
    subprocess.run([sys.executable, str(root / "scripts/test-flow.py")], cwd=root, check=True)
if args.browser:
    subprocess.run(["npm", "run", "test:e2e"], cwd=root / "client", check=True)
print("Pipeline local completado.")
