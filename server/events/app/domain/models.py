from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal


class DomainError(Exception):
    def __init__(self, message: str, status: int = 400, code: str = 'invalid_request'):
        super().__init__(message)
        self.message, self.status, self.code = message, status, code


@dataclass(frozen=True)
class Sector:
    id: str
    name: str
    price: Decimal
    capacity: int
    available: int

    def to_dict(self):
        return {'id': self.id, 'name': self.name, 'price': float(self.price),
                'capacity': self.capacity, 'available': self.available}


@dataclass(frozen=True)
class Event:
    id: str
    title: str
    description: str
    date: datetime
    venue: str
    city: str
    category: str
    image_url: str
    status: str
    organizer_id: str
    sectors: tuple[Sector, ...]

    def to_dict(self):
        return {'id': self.id, 'title': self.title, 'description': self.description,
                'date': self.date.astimezone(timezone.utc).isoformat(), 'venue': self.venue,
                'city': self.city, 'category': self.category, 'imageUrl': self.image_url,
                'status': self.status, 'organizerId': self.organizer_id,
                'sectors': [s.to_dict() for s in self.sectors]}

    def assert_purchasable(self):
        if self.status != 'publicado' or self.date <= datetime.now(timezone.utc):
            raise DomainError('Este evento no admite nuevas compras.', 409, 'event_unavailable')
