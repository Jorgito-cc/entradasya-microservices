from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4, uuid5, NAMESPACE_URL
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from app.domain.models import Event, Sector, DomainError

SCHEMA = '''
CREATE TABLE IF NOT EXISTS events (
 id uuid PRIMARY KEY, title text NOT NULL, description text NOT NULL,
 event_date timestamptz NOT NULL, venue text NOT NULL, city text NOT NULL,
 category text NOT NULL CHECK(category IN ('Conciertos','Deportes','Ferias','Charlas')),
 image_url text NOT NULL, status text NOT NULL CHECK(status IN ('borrador','publicado','cancelado')),
 organizer_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sectors (
 id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES events(id), name text NOT NULL,
 price numeric(12,2) NOT NULL CHECK(price >= 0), capacity integer NOT NULL CHECK(capacity > 0),
 available integer NOT NULL CHECK(available >= 0 AND available <= capacity)
);
CREATE INDEX IF NOT EXISTS idx_sectors_event ON sectors(event_id);
CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_public_date ON events(event_date) WHERE status='publicado';
CREATE TABLE IF NOT EXISTS reservations (
 order_id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES events(id),
 sector_id uuid NOT NULL REFERENCES sectors(id), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 6),
 released boolean NOT NULL DEFAULT false, response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reservations_sector ON reservations(sector_id);
'''


class PostgresEventRepository:
    def __init__(self, pool):
        self.pool = pool

    def initialize(self):
        with self.pool.connection() as conn:
            conn.execute(SCHEMA)
        self.seed()

    @staticmethod
    def _event(conn, event_id, lock=False):
        row = conn.execute('SELECT * FROM events WHERE id=%s' + (' FOR UPDATE' if lock else ''), (event_id,)).fetchone()
        if not row:
            raise DomainError('Evento no encontrado.', 404, 'not_found')
        sectors = conn.execute('SELECT * FROM sectors WHERE event_id=%s ORDER BY price,id', (event_id,)).fetchall()
        return Event(str(row['id']), row['title'], row['description'], row['event_date'], row['venue'],
                     row['city'], row['category'], row['image_url'], row['status'], str(row['organizer_id']),
                     tuple(Sector(str(s['id']), s['name'], s['price'], s['capacity'], s['available']) for s in sectors))

    def get(self, event_id):
        with self.pool.connection() as conn:
            return self._event(conn, event_id)

    def list_events(self, search='', category='', city='', organizer_id=None):
        where, params = [], []
        if organizer_id:
            where.append('organizer_id=%s'); params.append(organizer_id)
        else:
            where.append("status='publicado'")
        if search:
            where.append('(title ILIKE %s OR description ILIKE %s OR venue ILIKE %s)')
            params.extend(['%'+search+'%']*3)
        if category:
            where.append('category=%s'); params.append(category)
        if city:
            where.append('city ILIKE %s'); params.append(city)
        with self.pool.connection() as conn:
            rows = conn.execute('SELECT id FROM events WHERE '+' AND '.join(where)+' ORDER BY event_date,id', params).fetchall()
            return [self._event(conn, r['id']) for r in rows]

    def save(self, payload, organizer_id, event_id=None):
        new = event_id is None
        event_id = event_id or str(uuid4())
        with self.pool.connection() as conn:
            if not new:
                existing = self._event(conn, event_id, lock=True)
                if existing.organizer_id != organizer_id:
                    raise DomainError('Este evento pertenece a otro organizador.', 403, 'forbidden')
            values = (payload['title'], payload['description'], payload['date'], payload['venue'],
                      payload['city'], payload['category'], payload['imageUrl'], payload['status'])
            if new:
                conn.execute('INSERT INTO events(id,title,description,event_date,venue,city,category,image_url,status,organizer_id) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)', (event_id,*values,organizer_id))
            else:
                conn.execute('UPDATE events SET title=%s,description=%s,event_date=%s,venue=%s,city=%s,category=%s,image_url=%s,status=%s WHERE id=%s', (*values,event_id))
            old = {str(s['id']):s for s in conn.execute('SELECT * FROM sectors WHERE event_id=%s FOR UPDATE', (event_id,)).fetchall()}
            keep = set()
            for sector in payload['sectors']:
                sector_id = sector.get('id') or str(uuid4())
                if sector_id in keep:
                    raise DomainError('Un sector no puede repetirse.')
                keep.add(sector_id)
                if sector.get('id') and sector_id not in old:
                    raise DomainError('El sector indicado no pertenece al evento.')
                if sector_id in old:
                    occupied = old[sector_id]['capacity'] - old[sector_id]['available']
                    if sector['capacity'] < occupied:
                        raise DomainError(f"La capacidad de {sector['name']} no puede ser menor a las {occupied} entradas reservadas o vendidas.",409,'capacity_conflict')
                    conn.execute('UPDATE sectors SET name=%s,price=%s,capacity=%s,available=%s WHERE id=%s',
                                 (sector['name'],sector['price'],sector['capacity'],sector['capacity']-occupied,sector_id))
                else:
                    conn.execute('INSERT INTO sectors(id,event_id,name,price,capacity,available) VALUES(%s,%s,%s,%s,%s,%s)',
                                 (sector_id,event_id,sector['name'],sector['price'],sector['capacity'],sector['capacity']))
            for sector_id in old.keys()-keep:
                has_history = conn.execute('SELECT 1 FROM reservations WHERE sector_id=%s LIMIT 1',(sector_id,)).fetchone()
                if has_history:
                    raise DomainError('No podés eliminar un sector con historial de reservas; editá su capacidad o nombre.',409,'sector_has_reservations')
                conn.execute('DELETE FROM sectors WHERE id=%s',(sector_id,))
            return self._event(conn,event_id)

    def change_status(self,event_id,organizer_id,status):
        with self.pool.connection() as conn:
            event=self._event(conn,event_id,lock=True)
            if event.organizer_id != organizer_id:
                raise DomainError('Este evento pertenece a otro organizador.',403,'forbidden')
            conn.execute('UPDATE events SET status=%s WHERE id=%s',(status,event_id))
            return self._event(conn,event_id)

    def reserve(self,order_id,event_id,sector_id,quantity):
        with self.pool.connection() as conn:
            conn.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',('events:'+order_id,))
            previous=conn.execute('SELECT * FROM reservations WHERE order_id=%s',(order_id,)).fetchone()
            if previous:
                if str(previous['event_id']) != event_id or str(previous['sector_id']) != sector_id or previous['quantity'] != quantity:
                    raise DomainError('El pedido ya tiene una reserva con otros datos.',409,'idempotency_conflict')
                if previous['released']:
                    raise DomainError('La reserva de este pedido ya fue liberada.',409,'reservation_released')
                return previous['response']
            event=self._event(conn,event_id,lock=True)
            event.assert_purchasable()
            sector=next((s for s in event.sectors if s.id==sector_id),None)
            if not sector:
                raise DomainError('Sector no encontrado.',404,'not_found')
            updated=conn.execute('UPDATE sectors SET available=available-%s WHERE id=%s AND available>=%s RETURNING *',
                                 (quantity,sector_id,quantity)).fetchone()
            if not updated:
                raise DomainError('No hay suficientes entradas disponibles en este sector.',409,'sold_out')
            snapshot=self._event(conn,event_id)
            chosen=next(s for s in snapshot.sectors if s.id==sector_id)
            response={'event':snapshot.to_dict(),'sector':chosen.to_dict(),'quantity':quantity,'total':float(sector.price*quantity)}
            conn.execute('INSERT INTO reservations(order_id,event_id,sector_id,quantity,response) VALUES(%s,%s,%s,%s,%s)',
                         (order_id,event_id,sector_id,quantity,Jsonb(response)))
            return response

    def release(self,order_id):
        with self.pool.connection() as conn:
            conn.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',('events:'+order_id,))
            reservation=conn.execute('SELECT * FROM reservations WHERE order_id=%s FOR UPDATE',(order_id,)).fetchone()
            if not reservation:
                return {'released':False}
            if reservation['released']:
                return {'released':True}
            conn.execute('SELECT id FROM events WHERE id=%s FOR UPDATE',(reservation['event_id'],))
            conn.execute('UPDATE sectors SET available=available+%s WHERE id=%s',(reservation['quantity'],reservation['sector_id']))
            conn.execute('UPDATE reservations SET released=true WHERE order_id=%s',(order_id,))
            return {'released':True}

    def seed(self):
        organizer='22222222-2222-4222-8222-222222222222'
        data=[
          ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Noche Andina','Una noche para sentir la música. Bandas en vivo, sonidos andinos y un encuentro inolvidable bajo las estrellas.','2027-03-20T23:00:00+00:00','Teatro al Aire Libre','La Paz','Conciertos','/images/concierto.jpg',180,320),
          (str(uuid5(NAMESPACE_URL,'entradasya:clasico')),'Clásico de altura','Viví la pasión del fútbol desde la tribuna. Un encuentro que se juega con el corazón.','2027-04-11T20:00:00+00:00','Estadio Hernando Siles','La Paz','Deportes','/images/deportes.jpg',90,180),
          (str(uuid5(NAMESPACE_URL,'entradasya:feria')),'Hecho en Bolivia','Diseño, sabores y talento local en un mismo lugar. Descubrí emprendimientos y experiencias para compartir.','2027-04-24T14:00:00+00:00','Campo Ferial Chuquiago Marka','La Paz','Ferias','/images/feria.jpg',35,70),
          (str(uuid5(NAMESPACE_URL,'entradasya:ideas')),'Ideas que conectan','Conversaciones con personas que están creando el futuro. Tecnología, creatividad y nuevas perspectivas.','2027-05-08T19:00:00+00:00','Centro Cultural Franco Alemán','Santa Cruz','Charlas','/images/charla.jpg',60,120),
          (str(uuid5(NAMESPACE_URL,'entradasya:acustico')),'Atardecer acústico','Canciones cercanas, buena compañía y una puesta de sol para recordar. Una experiencia íntima de música en vivo.','2027-05-22T21:00:00+00:00','Jardín Botánico','Cochabamba','Conciertos','/images/concierto.jpg',100,190),
          (str(uuid5(NAMESPACE_URL,'entradasya:creativa')),'Feria Creativa','Un fin de semana de arte, gastronomía y proyectos independientes para descubrir con amigos.','2027-06-05T14:00:00+00:00','Parque Urbano Central','La Paz','Ferias','/images/feria.jpg',30,60),
        ]
        with self.pool.connection() as conn:
            for event_id,title,description,date,venue,city,category,image,price,vip in data:
                inserted=conn.execute('INSERT INTO events(id,title,description,event_date,venue,city,category,image_url,status,organizer_id) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT(id) DO NOTHING RETURNING id',
                  (event_id,title,description,date,venue,city,category,image,'publicado',organizer)).fetchone()
                if not inserted:
                    continue
                for label,cost,capacity in [('General',price,500),('VIP',vip,100)]:
                    sector_id = ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa'+('1' if label=='General' else '2')) if event_id==data[0][0] else str(uuid5(UUID(event_id),label))
                    conn.execute('INSERT INTO sectors(id,event_id,name,price,capacity,available) VALUES(%s,%s,%s,%s,%s,%s)',(sector_id,event_id,label,cost,capacity,capacity))
