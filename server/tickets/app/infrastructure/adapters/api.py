from datetime import datetime,timezone
from uuid import UUID
from fastapi import APIRouter,Depends,Query
from fastapi.responses import FileResponse
from pydantic import BaseModel,ConfigDict,Field,field_validator


class IssueInput(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    orderId: UUID
    userId: UUID
    eventId: UUID
    eventTitle: str = Field(min_length=1,max_length=200)
    eventDate: datetime
    venue: str = Field(min_length=1,max_length=200)
    city: str = Field(min_length=1,max_length=100)
    sectorName: str = Field(min_length=1,max_length=100)
    quantity: int = Field(ge=1,le=6,strict=True)

    @field_validator('eventDate')
    @classmethod
    def aware_date(cls,value):
        if value.tzinfo is None:
            raise ValueError('La fecha debe incluir zona horaria.')
        return value.astimezone(timezone.utc)


def create_router(service,security):
    router=APIRouter()
    client=security.require_role('cliente')

    @router.post('/internal/tickets',status_code=201,dependencies=[Depends(security.internal)])
    def issue(body: IssueInput):
        return service.issue(body.model_dump(mode='json'))

    @router.get('/internal/tickets',dependencies=[Depends(security.internal)])
    def for_order(orderId: UUID):
        return service.for_order(str(orderId))

    @router.get('/internal/tickets/validate',dependencies=[Depends(security.internal)])
    def validate(code: str = Query(min_length=1,max_length=100)):
        return service.validate(code)

    @router.get('/api/tickets')
    def mine(user=Depends(client)):
        return service.for_user(user['sub'])

    @router.get('/api/tickets/{ticket_id}/pdf')
    def pdf(ticket_id: UUID,user=Depends(client)):
        path=service.pdf(str(ticket_id),user['sub'])
        return FileResponse(path,media_type='application/pdf',filename=f'EntradasYa-{ticket_id}.pdf',
                            headers={'Cache-Control':'private, no-store'})

    @router.get('/api/tickets/{ticket_id}')
    def detail(ticket_id: UUID,user=Depends(client)):
        return service.detail(str(ticket_id),user['sub'])

    return router
