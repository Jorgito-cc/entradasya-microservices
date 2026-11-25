from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator


class StrictBody(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)


class SectorInput(StrictBody):
    id: UUID | None = None
    name: str = Field(min_length=1,max_length=100)
    price: Decimal = Field(ge=0,le=1000000,max_digits=12,decimal_places=2)
    capacity: int = Field(ge=1,le=1000000,strict=True)


class EventInput(StrictBody):
    title: str = Field(min_length=3,max_length=200)
    description: str = Field(min_length=10,max_length=5000)
    date: datetime
    venue: str = Field(min_length=2,max_length=200)
    city: str = Field(min_length=2,max_length=100)
    category: Literal['Conciertos','Deportes','Ferias','Charlas']
    imageUrl: str = Field(default='/images/concierto.jpg',max_length=2000)
    status: Literal['borrador','publicado','cancelado'] = 'borrador'
    sectors: list[SectorInput] = Field(min_length=1,max_length=20)

    @field_validator('date')
    @classmethod
    def timezone_required(cls,value):
        if value.tzinfo is None:
            raise ValueError('La fecha debe incluir zona horaria.')
        return value

    @field_validator('imageUrl')
    @classmethod
    def image_path(cls,value):
        if not (value.startswith('/images/') or value.startswith('https://') or value.startswith('http://')):
            raise ValueError('Usá una imagen local /images/ o una URL http(s).')
        return value

    def to_payload(self):
        body=self.model_dump()
        for sector in body['sectors']:
            if sector['id'] is not None:
                sector['id']=str(sector['id'])
        return body


class StatusInput(StrictBody):
    status: Literal['borrador','publicado','cancelado']


class ReservationInput(StrictBody):
    orderId: UUID
    eventId: UUID
    sectorId: UUID
    quantity: int = Field(ge=1,le=6,strict=True)


def create_router(service,security):
    router=APIRouter()
    organizer=security.require_role('organizador')

    @router.get('/api/events')
    def catalog(search: str = Query(default='',max_length=200),category: str = Query(default='',max_length=30),city: str = Query(default='',max_length=100)):
        return service.catalog(search,category,city)

    @router.get('/api/events/mine')
    def mine(user=Depends(organizer)):
        return service.mine(user['sub'])

    @router.get('/api/events/{event_id}')
    def detail(event_id: UUID,user=Depends(security.optional_user)):
        return service.detail(str(event_id),user)

    @router.post('/api/events',status_code=201)
    def create(body: EventInput,user=Depends(organizer)):
        return service.save(body.to_payload(),user['sub'])

    @router.put('/api/events/{event_id}')
    def update(event_id: UUID,body: EventInput,user=Depends(organizer)):
        return service.save(body.to_payload(),user['sub'],str(event_id))

    @router.patch('/api/events/{event_id}/status')
    def status(event_id: UUID,body: StatusInput,user=Depends(organizer)):
        return service.change_status(str(event_id),user['sub'],body.status)

    @router.get('/internal/events/{event_id}',dependencies=[Depends(security.internal)])
    def internal_event(event_id: UUID):
        return service.detail(str(event_id),internal=True)

    @router.post('/internal/reservations',dependencies=[Depends(security.internal)])
    def reserve(body: ReservationInput):
        return service.reserve(str(body.orderId),str(body.eventId),str(body.sectorId),body.quantity)

    @router.post('/internal/reservations/{order_id}/release',dependencies=[Depends(security.internal)])
    def release(order_id: UUID):
        return service.release(str(order_id))

    return router
