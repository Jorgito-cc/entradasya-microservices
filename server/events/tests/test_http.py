from datetime import datetime,timedelta,timezone
from uuid import uuid4
import jwt
from fastapi.testclient import TestClient
from app.main import create_app
from app.infrastructure.config import Settings


def test_http_roles_ownership_and_internal_security(isolated_pool):
    settings=Settings.load()
    def auth(role='organizador',subject='22222222-2222-4222-8222-222222222222',issuer=None,expired=False):
        token=jwt.encode({'sub':subject,'role':role,'iss':issuer or settings.jwt_issuer,'aud':settings.jwt_audience,
            'exp':datetime.now(timezone.utc)+timedelta(minutes=-1 if expired else 5)},settings.jwt_secret,algorithm='HS256')
        return {'Authorization':'Bearer '+token}
    with TestClient(create_app(settings,isolated_pool)) as client:
        body={'title':'Borrador privado','description':'Una descripción completa para probar permisos.',
              'date':'2027-12-20T20:00:00Z','venue':'Teatro','city':'La Paz','category':'Conciertos',
              'imageUrl':'/images/concierto.jpg','status':'borrador','sectors':[{'name':'General','price':40,'capacity':10}]}
        assert client.post('/api/events',json=body).status_code==401
        assert client.post('/api/events',json=body,headers=auth(role='cliente')).status_code==403
        response=client.post('/api/events',json=body,headers=auth()); assert response.status_code==201
        event=response.json(); url='/api/events/'+event['id']
        assert client.get(url).status_code==404
        assert client.get(url,headers=auth()).status_code==200
        assert client.put(url,json=body,headers=auth(subject=str(uuid4()))).status_code==403
        assert client.get('/api/events/mine',headers=auth(issuer='otro')).status_code==401
        assert client.get('/api/events/mine',headers=auth(expired=True)).status_code==401
        assert client.get('/internal/events/'+event['id']).status_code==401
        assert client.get('/internal/events/'+event['id'],headers={'X-Service-Key':settings.service_key}).status_code==200
        assert client.patch(url+'/status',json={'status':'publicado'},headers=auth()).status_code==200
        reservation={'orderId':str(uuid4()),'eventId':event['id'],'sectorId':event['sectors'][0]['id'],'quantity':2}
        assert client.post('/internal/reservations',json=reservation,headers={'X-Service-Key':settings.service_key}).status_code==200
        assert client.post('/internal/reservations',json={**reservation,'quantity':True},headers={'X-Service-Key':settings.service_key}).status_code==422
