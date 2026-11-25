from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import pytest
from app.application.service import TicketService
from app.domain.models import DomainError
from app.infrastructure.adapters.postgres import PostgresTicketRepository
from app.infrastructure.adapters.pdf import PdfTicketDocument


def payload():
    return {'orderId':str(uuid4()),'userId':str(uuid4()),'eventId':str(uuid4()),'eventTitle':'Noche Andina',
            'eventDate':'2027-03-20T23:00:00Z','venue':'Teatro al Aire Libre','city':'La Paz','sectorName':'General','quantity':6}


@pytest.fixture
def repository(isolated_pool):
    repo=PostgresTicketRepository(isolated_pool)
    repo.initialize()
    return repo


def test_concurrent_emission_is_idempotent_and_pdf_recovers(repository,tmp_path):
    data=payload(); documents=PdfTicketDocument(tmp_path); service=TicketService(repository,documents)
    with ThreadPoolExecutor(max_workers=10) as executor:
        responses=list(executor.map(lambda _:service.issue(data),range(16)))
    assert all(r==responses[0] for r in responses)
    tickets=responses[0]['items']
    assert len(tickets)==len({t['code'] for t in tickets})==6
    assert len(list(tmp_path.glob('*.pdf')))==6
    target=tmp_path/f"{tickets[0]['id']}.pdf"
    assert target.read_bytes().startswith(b'%PDF-')
    target.unlink()
    assert service.issue(data)==responses[0]
    assert target.read_bytes().startswith(b'%PDF-')
    assert service.validate(tickets[0]['code'])['valid']
    assert not service.validate('inventado')['valid']
    with pytest.raises(DomainError) as error:
        service.detail(tickets[0]['id'],str(uuid4()))
    assert error.value.status==404
    changed={**data,'quantity':2}
    with pytest.raises(DomainError) as error:
        service.issue(changed)
    assert error.value.code=='idempotency_conflict'


def test_disk_failure_does_not_duplicate_tickets(repository,tmp_path):
    class BrokenDocuments:
        def ensure(self,ticket):
            raise OSError('disco temporalmente no disponible')
    data=payload()
    with pytest.raises(OSError):
        TicketService(repository,BrokenDocuments()).issue(data)
    before=repository.list_by_order(data['orderId'])
    assert len(before)==6
    recovered=TicketService(repository,PdfTicketDocument(tmp_path)).issue(data)
    assert [t['id'] for t in recovered['items']]==[t.id for t in before]
    assert len(list(tmp_path.glob('*.pdf')))==6
