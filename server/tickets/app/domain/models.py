from dataclasses import dataclass
from datetime import datetime, timezone


class DomainError(Exception):
    def __init__(self,message: str,status: int = 400,code: str = 'invalid_request'):
        super().__init__(message)
        self.message,self.status,self.code=message,status,code


@dataclass(frozen=True)
class Ticket:
    id: str
    order_id: str
    user_id: str
    event_id: str
    event_title: str
    event_date: datetime
    venue: str
    city: str
    sector_name: str
    code: str
    created_at: datetime

    def to_dict(self):
        return {'id':self.id,'orderId':self.order_id,'userId':self.user_id,'eventId':self.event_id,
                'eventTitle':self.event_title,'eventDate':self.event_date.astimezone(timezone.utc).isoformat(),
                'venue':self.venue,'city':self.city,'sectorName':self.sector_name,'code':self.code,
                'createdAt':self.created_at.astimezone(timezone.utc).isoformat()}
