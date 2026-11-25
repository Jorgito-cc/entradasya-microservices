from dataclasses import replace
from datetime import datetime,timedelta,timezone
from uuid import uuid4
import jwt
from fastapi.testclient import TestClient
from app.main import create_app
from app.infrastructure.config import Settings


def test_http_ownership_and_exact_qr_in_pdf(isolated_pool,tmp_path):
    from pypdf import PdfReader
    from io import BytesIO
    import zxingcpp
    settings=replace(Settings.load(),tickets_dir=tmp_path)
    owner=str(uuid4())
    def auth(subject=owner,role='cliente'):
        token=jwt.encode({'sub':subject,'role':role,'iss':settings.jwt_issuer,'aud':settings.jwt_audience,
            'exp':datetime.now(timezone.utc)+timedelta(minutes=5)},settings.jwt_secret,algorithm='HS256')
        return {'Authorization':'Bearer '+token}
    body={'orderId':str(uuid4()),'userId':owner,'eventId':str(uuid4()),'eventTitle':'Noche Andina',
          'eventDate':'2027-03-20T23:00:00Z','venue':'Teatro al Aire Libre','city':'La Paz','sectorName':'General','quantity':2}
    with TestClient(create_app(settings,isolated_pool)) as client:
        assert client.post('/internal/tickets',json=body).status_code==401
        response=client.post('/internal/tickets',json=body,headers={'X-Service-Key':settings.service_key})
        assert response.status_code==201
        items=response.json()['items']; ticket=items[0]
        url='/api/tickets/'+ticket['id']
        assert client.get(url+'/pdf').status_code==401
        assert client.get(url+'/pdf',headers=auth(subject=str(uuid4()))).status_code==404
        assert client.get(url+'/pdf',headers=auth(role='portero')).status_code==403
        pdf=client.get(url+'/pdf',headers=auth())
        assert pdf.status_code==200 and pdf.headers['content-type']=='application/pdf'
        reader=PdfReader(BytesIO(pdf.content)); assert len(reader.pages)==1
        assert 'Noche Andina' in reader.pages[0].extract_text()
        embedded=reader.pages[0].images[0].image
        assert zxingcpp.read_barcode(embedded).text==ticket['code']
        assert len(client.get('/api/tickets',headers=auth()).json()['items'])==2
        lookup=client.get('/internal/tickets/validate',params={'code':ticket['code']},headers={'X-Service-Key':settings.service_key})
        assert lookup.json()['ticket']['id']==ticket['id']
