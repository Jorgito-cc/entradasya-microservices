from app.application.ports import TicketRepository,TicketDocument
from app.domain.models import DomainError


class TicketService:
    def __init__(self,repository: TicketRepository,documents: TicketDocument):
        self.repository,self.documents=repository,documents

    def issue(self,payload):
        tickets=self.repository.issue(payload)
        # La transacción de emisión ya está confirmada. Un fallo de disco puede
        # recuperarse repitiendo el pedido sin volver a crear entradas.
        for ticket in tickets:
            self.documents.ensure(ticket)
        return {'items':[t.to_dict() for t in tickets]}

    def for_order(self,order_id):
        return {'items':[t.to_dict() for t in self.repository.list_by_order(order_id)]}

    def for_user(self,user_id):
        return {'items':[t.to_dict() for t in self.repository.list_by_user(user_id)]}

    def owned(self,ticket_id,user_id):
        ticket=self.repository.get(ticket_id)
        if ticket.user_id != user_id:
            raise DomainError('Entrada no encontrada.',404,'not_found')
        return ticket

    def detail(self,ticket_id,user_id):
        return self.owned(ticket_id,user_id).to_dict()

    def pdf(self,ticket_id,user_id):
        return self.documents.ensure(self.owned(ticket_id,user_id))

    def validate(self,code):
        ticket=self.repository.lookup_code(code)
        return {'valid':ticket is not None,'ticket':ticket.to_dict() if ticket else None}
