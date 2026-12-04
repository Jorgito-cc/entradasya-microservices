from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
import pytest
from reportlab.pdfgen import canvas
from app.infrastructure.adapters.pdf import PdfTicketDocument


@pytest.fixture
def pdf_bytes():
    buffer=BytesIO()
    document=canvas.Canvas(buffer)
    document.drawString(20,20,'Entrada de prueba')
    document.save()
    return buffer.getvalue()


def test_render_reuses_pdf_published_by_another_emitter(tmp_path,monkeypatch,pdf_bytes):
    documents=PdfTicketDocument(tmp_path)
    ticket=SimpleNamespace(id='ticket')
    target=tmp_path/'ticket.pdf'

    def render(_,temporary):
        temporary.write_bytes(pdf_bytes)
        target.write_bytes(pdf_bytes)

    def unexpected_replace(*_):
        pytest.fail('El PDF ya publicado no debe reemplazarse')

    monkeypatch.setattr(documents,'_render',render)
    monkeypatch.setattr('app.infrastructure.adapters.pdf.os.replace',unexpected_replace)
    assert documents.ensure(ticket)==target
    assert target.read_bytes()==pdf_bytes
    assert not list(tmp_path.glob('*.tmp'))


@pytest.mark.parametrize('winner',['complete','incomplete','invalid','absent'])
def test_replace_denied_requires_complete_winning_pdf(tmp_path,monkeypatch,pdf_bytes,winner):
    documents=PdfTicketDocument(tmp_path)
    ticket=SimpleNamespace(id='ticket')
    target=tmp_path/'ticket.pdf'
    denied=PermissionError('Destino abierto por otro proceso')
    monkeypatch.setattr(documents,'_render',lambda _,temporary:temporary.write_bytes(pdf_bytes))

    def competing_replace(temporary,destination):
        assert temporary.read_bytes()==pdf_bytes
        if winner=='complete':
            destination.write_bytes(pdf_bytes)
        elif winner=='incomplete':
            destination.write_bytes(pdf_bytes[:-16])
        elif winner=='invalid':
            destination.write_bytes(b'x'*200)
        raise denied

    monkeypatch.setattr('app.infrastructure.adapters.pdf.os.replace',competing_replace)
    if winner=='complete':
        assert documents.ensure(ticket)==target
        assert target.read_bytes()==pdf_bytes
    else:
        with pytest.raises(PermissionError) as error:
            documents.ensure(ticket)
        assert error.value is denied
    assert not list(tmp_path.glob('*.tmp'))


@pytest.mark.parametrize('persistent',[False,True])
def test_pdf_validation_retries_sharing_error_but_preserves_permission_failure(tmp_path,monkeypatch,pdf_bytes,persistent):
    documents=PdfTicketDocument(tmp_path)
    ticket=SimpleNamespace(id='ticket')
    target=tmp_path/'ticket.pdf'
    target.write_bytes(pdf_bytes)
    original_open=Path.open
    attempts=0

    def competing_open(path,*args,**kwargs):
        nonlocal attempts
        if path==target:
            attempts+=1
            if persistent or attempts==1:
                raise PermissionError('Destino temporalmente inaccesible')
        return original_open(path,*args,**kwargs)

    monkeypatch.setattr(Path,'open',competing_open)
    if persistent:
        with pytest.raises(PermissionError):
            documents.ensure(ticket)
        assert attempts==5
    else:
        assert documents.ensure(ticket)==target
        assert attempts==2
