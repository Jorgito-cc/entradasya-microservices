from uuid import uuid4
from psycopg.types.json import Jsonb
from app.domain.models import Ticket,DomainError

SCHEMA='''
CREATE TABLE IF NOT EXISTS ticket_batches (
 order_id uuid PRIMARY KEY, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tickets (
 id uuid PRIMARY KEY, order_id uuid NOT NULL REFERENCES ticket_batches(order_id), user_id uuid NOT NULL,
 event_id uuid NOT NULL, event_title text NOT NULL, event_date timestamptz NOT NULL,
 venue text NOT NULL, city text NOT NULL, sector_name text NOT NULL, code text NOT NULL UNIQUE,
 ordinal integer NOT NULL CHECK(ordinal BETWEEN 1 AND 6), created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(order_id,ordinal)
);
CREATE INDEX IF NOT EXISTS idx_tickets_user_created ON tickets(user_id,created_at DESC);
'''


class PostgresTicketRepository:
    def __init__(self,pool):
        self.pool=pool

    def initialize(self):
        with self.pool.connection() as conn:
            conn.execute(SCHEMA)

    @staticmethod
    def _ticket(row):
        return Ticket(str(row['id']),str(row['order_id']),str(row['user_id']),str(row['event_id']),row['event_title'],
                      row['event_date'],row['venue'],row['city'],row['sector_name'],row['code'],row['created_at'])

    def issue(self,payload):
        with self.pool.connection() as conn:
            conn.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',('tickets:'+payload['orderId'],))
            batch=conn.execute('SELECT payload FROM ticket_batches WHERE order_id=%s',(payload['orderId'],)).fetchone()
            if batch:
                if batch['payload'] != payload:
                    raise DomainError('El pedido ya tiene entradas emitidas con otros datos.',409,'idempotency_conflict')
            else:
                conn.execute('INSERT INTO ticket_batches(order_id,payload) VALUES(%s,%s)',(payload['orderId'],Jsonb(payload)))
                for ordinal in range(1,payload['quantity']+1):
                    conn.execute('INSERT INTO tickets(id,order_id,user_id,event_id,event_title,event_date,venue,city,sector_name,code,ordinal) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)',
                      (uuid4(),payload['orderId'],payload['userId'],payload['eventId'],payload['eventTitle'],payload['eventDate'],
                       payload['venue'],payload['city'],payload['sectorName'],'EY-'+str(uuid4()),ordinal))
            rows=conn.execute('SELECT * FROM tickets WHERE order_id=%s ORDER BY ordinal',(payload['orderId'],)).fetchall()
            return [self._ticket(r) for r in rows]

    def list_by_order(self,order_id):
        with self.pool.connection() as conn:
            return [self._ticket(r) for r in conn.execute('SELECT * FROM tickets WHERE order_id=%s ORDER BY ordinal',(order_id,)).fetchall()]

    def list_by_user(self,user_id):
        with self.pool.connection() as conn:
            return [self._ticket(r) for r in conn.execute('SELECT * FROM tickets WHERE user_id=%s ORDER BY created_at DESC,id',(user_id,)).fetchall()]

    def get(self,ticket_id):
        with self.pool.connection() as conn:
            row=conn.execute('SELECT * FROM tickets WHERE id=%s',(ticket_id,)).fetchone()
            if not row:
                raise DomainError('Entrada no encontrada.',404,'not_found')
            return self._ticket(row)

    def lookup_code(self,code):
        with self.pool.connection() as conn:
            row=conn.execute('SELECT * FROM tickets WHERE code=%s',(code,)).fetchone()
            return self._ticket(row) if row else None
