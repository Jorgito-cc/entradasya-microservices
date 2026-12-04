#!/usr/bin/env python3
"""Real HTTP acceptance tests. Creates isolated test events, then cancels them.

Requires the stack to be running. Pass --docker for the local Docker stack.
Briefly restarts events, payments, tickets and notifications to verify recovery.
Never stops PostgreSQL or Mailpit, and never deletes user data.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import sys
import time
import urllib.error
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from local import definition, env_file

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--docker", action="store_true", help="Use the containers from docker-local.ps1")
args = parser.parse_args()
services = ("auth", "events", "orders", "payments", "tickets", "notifications", "checkin")
URL = (
    {name: f"http://127.0.0.1:{8000 + index}" for index, name in enumerate(services, 1)}
    if args.docker else
    {name: definition(name)[2].removesuffix("/health") for name in services}
)
SERVICE_KEY = env_file(ROOT / "server/orders/.env")["SERVICE_KEY"]
checks = []
events = []
stopped = set()


def request(service, path, body=None, token=None, extra=None, method=None, binary=False):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    headers.update(extra or {})
    req = urllib.request.Request(URL[service] + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=55) as response:
            data = response.read()
            return response.status, data if binary else json.loads(data or b"{}")
    except urllib.error.HTTPError as error:
        raw = error.read()
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            data = raw.decode(errors="replace")
        return error.code, data


def check(condition, description, detail=None):
    if not condition:
        raise AssertionError(description + (": " + str(detail) if detail is not None else ""))
    checks.append(description)
    print("OK " + description, flush=True)


def expected(service, path, body=None, token=None, status=200, **kwargs):
    actual, data = request(service, path, body, token, **kwargs)
    if actual != status:
        raise AssertionError(f"{service} {path}: HTTP{actual}, esperado{status}: {data}")
    return data


def process(action, name):
    if args.docker:
        container = f"entradasya-{name}"
        label = subprocess.check_output(["docker", "inspect", "--type", "container", "--format",
                                         '{{index .Config.Labels "dev.entradasya.local"}}', container], text=True).strip()
        if label != "true":
            raise RuntimeError(f"{container} no pertenece al entorno Docker local de EntradasYa.")
        command = ["docker", action, container]
    else:
        command = [sys.executable, str(ROOT / "scripts/local.py"), action, name]
    subprocess.run(command, cwd=ROOT, check=True)
    (stopped.add if action == "stop" else stopped.discard)(name)
    if args.docker and action == "start":
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            try:
                with urllib.request.urlopen(URL[name] + "/health", timeout=2) as response:
                    if response.status == 200:
                        return
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(0.3)
        raise RuntimeError(f"{container} no recuperó su salud tras reiniciar.")


def login(email, password):
    return expected("auth", "/api/auth/login", {"email": email, "password": password})["token"]


def create_event(organizer, title, capacity=30, price=25):
    body = {"title": "Prueba automática · " + title, "description": "Evento de integración creado por test-flow.py para verificar compras, recuperación y acceso.",
            "date": "2027-11-20T23:00:00Z", "venue": "Sala de pruebas", "city": "La Paz", "category": "Charlas",
            "imageUrl": "/images/charla.jpg", "status": "borrador", "sectors": [{"name": "General", "price": price, "capacity": capacity}]}
    event = expected("events", "/api/events", body, organizer, status=201)
    events.append(event["id"])
    expected("events", "/api/events/" + event["id"] + "/status", {"status": "publicado"}, organizer, method="PATCH")
    return expected("events", "/api/events/" + event["id"])


def purchase(client, event, quantity=1, last4="4242", key=None):
    return request("orders", "/api/orders", {"eventId": event["id"], "sectorId": event["sectors"][0]["id"], "quantity": quantity, "cardLast4": last4},
                   client, {"Idempotency-Key": key or str(uuid.uuid4())})


organizer = None
try:
    for name in URL:
        check(request(name, "/health")[0] == 200, "Salud " + name)
    organizer = login("organizador@entradasya.test", "Organizador123!")
    porter = login("portero@entradasya.test", "Portero123!")
    unique = uuid.uuid4().hex[:12]
    registration = expected("auth", "/api/auth/register", {"name": "Cliente integración", "email": f"test-{unique}@entradasya.test", "password": "Prueba1234!"}, status=201)
    client = registration["token"]
    check(registration["user"]["role"] == "cliente", "Registro real y JWT de cliente")
    check(expected("auth", "/api/auth/me", token=client)["id"] == registration["user"]["id"], "JWT válido en auth/me")
    check(request("orders", "/api/orders")[0] == 401, "Historial protegido sin sesión")
    check(request("orders", "/api/orders", token=porter)[0] == 403, "Portero no puede acceder a compras")
    check(request("payments", "/internal/payments", {})[0] == 401, "Payments interno protegido")
    check(request("notifications", "/internal/notifications/confirmation", {})[0] == 401, "Notifications interno protegido")
    event = create_event(organizer, unique)
    other_event = create_event(organizer, "otro evento " + unique, capacity=2)
    key = str(uuid.uuid4())
    status, order = purchase(client, event, quantity=2, key=key)
    check(status == 201 and order["status"] == "pagada" and len(order["tickets"]) == 2, "Compra completa emite dos entradas", order)
    check(order["notificationSent"], "Confirmación enviada por notifications a Mailpit")
    repeated_status, repeated = purchase(client, event, quantity=2, key=key)
    check(repeated_status == 201 and repeated["id"] == order["id"] and [t["id"] for t in repeated["tickets"]] == [t["id"] for t in order["tickets"]], "Reintento de compra no duplica orden ni entradas")
    check(purchase(client, event, quantity=1, key=key)[0] == 409, "Misma clave con otro contenido devuelve conflicto")
    check(purchase(client, event, quantity=7)[0] == 400, "Máximo seis entradas por compra")
    ticket = order["tickets"][0]
    pdf_status, pdf = request("tickets", f"/api/tickets/{ticket['id']}/pdf", token=client, binary=True)
    check(pdf_status == 200 and pdf.startswith(b"%PDF-"), "Descarga autenticada de PDF real")
    stranger = login("cliente@entradasya.test", "Cliente123!")
    check(request("tickets", f"/api/tickets/{ticket['id']}/pdf", token=stranger)[0] == 404, "Otra cuenta no puede descargar entradas ajenas")
    invalid = expected("checkin", "/api/checkin", {"eventId": event["id"], "code": "EY-" + str(uuid.uuid4())}, porter)
    check(not invalid["allowed"] and invalid["reason"] == "invalido", "Puerta rechaza código inexistente")
    wrong = expected("checkin", "/api/checkin", {"eventId": other_event["id"], "code": ticket["code"]}, porter)
    check(not wrong["allowed"] and wrong["reason"] == "otro_evento", "Puerta rechaza entrada de otro evento")
    def scan(_):
        return expected("checkin", "/api/checkin", {"eventId": event["id"], "code": ticket["code"]}, porter)
    with ThreadPoolExecutor(max_workers=12) as pool:
        scans = list(pool.map(scan, range(12)))
    check(sum(bool(item["allowed"]) for item in scans) == 1, "Doce escaneos simultáneos permiten un solo ingreso")
    duplicates = [item for item in scans if not item["allowed"]]
    check(all(item["reason"] == "ya_utilizada" and item.get("firstEntryAt") for item in duplicates), "Doble escaneo informa fecha original")
    check(expected("checkin", "/api/checkin/stats?eventId=" + event["id"], token=porter)["count"] == 1, "Contador de ingresos real")
    before = expected("events", "/api/events/" + event["id"])["sectors"][0]["available"]
    reject_status, reject_order = purchase(client, event, quantity=2, last4="0000")
    after = expected("events", "/api/events/" + event["id"])["sectors"][0]["available"]
    check(reject_status == 201 and reject_order["status"] == "rechazada" and before == after, "Pago rechazado libera exactamente los cupos reservados")
    process("stop", "notifications")
    outage_status, outage_order = purchase(client, event)
    check(outage_status == 201 and outage_order["status"] == "pagada" and len(outage_order["tickets"]) == 1 and not outage_order["notificationSent"], "Compra válida con notifications apagado")
    process("start", "notifications")
    recovered = expected("orders", f"/api/orders/{outage_order['id']}/retry", {}, client)
    check(recovered["notificationSent"], "Reintento recupera correo sin nueva compra")
    process("stop", "tickets")
    issuance_status, issuance = purchase(client, event)
    check(issuance_status == 201 and issuance["status"] == "pagada" and issuance["deliveryPending"], "Caída de tickets conserva el pago para recuperar emisión")
    process("start", "tickets")
    recovered = expected("orders", f"/api/orders/{issuance['id']}/retry", {}, client)
    check(len(recovered["tickets"]) == 1 and not recovered["deliveryPending"], "Emisión recuperada sin doble cobro")
    process("stop", "payments")
    uncertain_key = str(uuid.uuid4())
    unavailable_status, _ = purchase(client, event, key=uncertain_key)
    check(unavailable_status == 503, "Pago temporalmente no disponible deja compra recuperable")
    process("start", "payments")
    recovered_status, recovered = purchase(client, event, key=uncertain_key)
    check(recovered_status == 201 and recovered["status"] == "pagada", "Misma clave recupera pago pendiente")
    process("stop", "events")
    event_outage_key = str(uuid.uuid4())
    event_outage_status, _ = purchase(client, event, key=event_outage_key)
    check(event_outage_status == 503, "Catálogo no disponible conserva una compra pendiente sin reservar")
    pending = expected("orders", "/api/orders", token=client)["items"]
    pending_id = next(item["id"] for item in pending if item["status"] == "pendiente")
    check(expected("orders", "/api/orders/" + pending_id, token=client)["eventDate"] == "", "Compra sin snapshot se puede consultar sin inventar datos del evento")
    process("start", "events")
    event_recovered_status, event_recovered = purchase(client, event, key=event_outage_key)
    check(event_recovered_status == 201 and event_recovered["status"] == "pagada", "Reserva pendiente se recupera con el mismo identificador")
    small = create_event(organizer, "cupos " + unique, capacity=3)
    with ThreadPoolExecutor(max_workers=9) as pool:
        purchases = list(pool.map(lambda _: purchase(client, small), range(9)))
    check(sum(status == 201 and item["status"] == "pagada" for status, item in purchases) == 3 and
          all(status in (201, 409) for status, _ in purchases), "Nueve compras simultáneas venden solo tres cupos", purchases)
    check(expected("events", "/api/events/" + small["id"])["sectors"][0]["available"] == 0, "Evento agotado nunca tiene disponibilidad negativa")
    free = create_event(organizer, "gratuito " + unique, capacity=1, price=0)
    free_status, free_order = purchase(client, free)
    check(free_status == 201 and free_order["status"] == "pagada" and free_order["total"] == 0, "Sector gratuito funciona en el flujo completo")
    sales = expected("orders", "/api/orders/sales?eventId=" + event["id"], token=organizer)
    check(sales["sold"] == 6 and sales["revenue"] == 150, "Ventas del organizador excluyen pagos rechazados")
    same_key = str(uuid.uuid4())
    with ThreadPoolExecutor(max_workers=12) as pool:
        attempts = list(pool.map(lambda _: purchase(client, event, key=same_key), range(12)))
    check(all(status == 201 for status, _ in attempts) and len({item["id"] for _, item in attempts}) == 1, "Compras simultáneas con misma clave comparten una orden")
    final = expected("orders", "/api/orders/" + attempts[0][1]["id"], token=client)
    check(final["status"] == "pagada" and len(final["tickets"]) == 1, "Orden concurrente termina con una sola entrada")
    print(f"\n{len(checks)} comprobaciones de aceptación aprobadas.", flush=True)
finally:
    for name in list(stopped):
        process("start", name)
    if organizer:
        for event_id in events:
            request("events", "/api/events/" + event_id + "/status", {"status": "cancelado"}, organizer, method="PATCH")
    report = ROOT / ".local/test-flow-report.json"
    report.parent.mkdir(exist_ok=True)
    report.write_text(json.dumps({"timestamp": datetime.now(timezone.utc).isoformat(), "passed": len(checks), "checks": checks}, ensure_ascii=False, indent=2))
