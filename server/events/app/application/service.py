from app.application.ports import EventRepository
from app.domain.models import DomainError


class EventService:
    def __init__(self, repository: EventRepository):
        self.repository = repository

    def catalog(self, search='', category='', city=''):
        return {'items': [e.to_dict() for e in self.repository.list_events(search, category, city)]}

    def mine(self, organizer_id):
        return {'items': [e.to_dict() for e in self.repository.list_events(organizer_id=organizer_id)]}

    def detail(self, event_id, user=None, internal=False):
        event = self.repository.get(event_id)
        if not internal and event.status != 'publicado' and (not user or user.get('sub') != event.organizer_id):
            raise DomainError('Evento no encontrado.', 404, 'not_found')
        return event.to_dict()

    def save(self, payload, organizer_id, event_id=None):
        return self.repository.save(payload, organizer_id, event_id).to_dict()

    def change_status(self, event_id, organizer_id, status):
        return self.repository.change_status(event_id, organizer_id, status).to_dict()

    def reserve(self, order_id, event_id, sector_id, quantity):
        if not 1 <= quantity <= 6:
            raise DomainError('Podés comprar de 1 a 6 entradas por pedido.')
        return self.repository.reserve(order_id, event_id, sector_id, quantity)

    def release(self, order_id):
        return self.repository.release(order_id)
