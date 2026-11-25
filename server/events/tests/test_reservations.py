from concurrent.futures import ThreadPoolExecutor
from datetime import datetime,timezone
from uuid import uuid4
import pytest
from app.domain.models import DomainError
from app.infrastructure.adapters.postgres import PostgresEventRepository

OWNER='22222222-2222-4222-8222-222222222222'


def make_event(repository,capacity=6):
    return repository.save({'title':'Prueba concurrente','description':'Evento aislado para comprobar la integridad de los cupos.',
       'date':datetime(2027,12,20,tzinfo=timezone.utc),'venue':'Teatro de pruebas','city':'La Paz','category':'Conciertos',
       'imageUrl':'/images/concierto.jpg','status':'publicado','sectors':[{'name':'General','price':20,'capacity':capacity}]},OWNER)


@pytest.fixture
def repository(isolated_pool):
    result=PostgresEventRepository(isolated_pool)
    result.initialize()
    return result


def test_concurrent_orders_never_oversell(repository):
    event=make_event(repository)
    def reserve(_):
        try:
            return repository.reserve(str(uuid4()),event.id,event.sectors[0].id,2)
        except DomainError as exc:
            assert exc.status==409 and exc.code=='sold_out'
            return None
    with ThreadPoolExecutor(max_workers=12) as executor:
        results=list(executor.map(reserve,range(24)))
    assert sum(r is not None for r in results)==3
    assert repository.get(event.id).sectors[0].available==0


def test_same_order_concurrent_retry_and_release_after_cancel(repository):
    event=make_event(repository,capacity=10)
    order=str(uuid4())
    with ThreadPoolExecutor(max_workers=10) as executor:
        responses=list(executor.map(lambda _:repository.reserve(order,event.id,event.sectors[0].id,3),range(20)))
    assert all(r==responses[0] for r in responses)
    assert repository.get(event.id).sectors[0].available==7
    repository.change_status(event.id,OWNER,'cancelado')
    with ThreadPoolExecutor(max_workers=10) as executor:
        assert all(r['released'] for r in executor.map(lambda _:repository.release(order),range(20)))
    assert repository.get(event.id).sectors[0].available==10
    with pytest.raises(DomainError,match='liberada'):
        repository.reserve(order,event.id,event.sectors[0].id,3)


def test_edit_keeps_occupied_capacity_and_reservation_snapshot(repository):
    event=make_event(repository,capacity=10)
    order=str(uuid4()); sector=event.sectors[0]
    original=repository.reserve(order,event.id,sector.id,3)
    payload=event.to_dict()
    payload['sectors']=[{'id':sector.id,'name':'General renovada','price':50,'capacity':20}]
    edited=repository.save(payload,OWNER,event.id)
    assert edited.sectors[0].available==17
    assert repository.reserve(order,event.id,sector.id,3)==original
    payload['sectors'][0]['capacity']=2
    with pytest.raises(DomainError) as error:
        repository.save(payload,OWNER,event.id)
    assert error.value.code=='capacity_conflict'
    assert repository.get(event.id).sectors[0].capacity==20
    with pytest.raises(DomainError) as error:
        repository.reserve(order,event.id,sector.id,2)
    assert error.value.code=='idempotency_conflict'


def test_cancelled_and_past_event_reject_new_reservations(repository):
    event=make_event(repository)
    repository.change_status(event.id,OWNER,'cancelado')
    with pytest.raises(DomainError) as error:
        repository.reserve(str(uuid4()),event.id,event.sectors[0].id,1)
    assert error.value.code=='event_unavailable'
