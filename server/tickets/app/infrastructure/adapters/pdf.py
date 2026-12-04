from io import BytesIO
from pathlib import Path
from time import sleep
from uuid import uuid4
from zoneinfo import ZoneInfo
import os
import qrcode
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from app.domain.models import Ticket


class PdfTicketDocument:
    """Adaptador de archivos: PDF + QR auténtico, reemplazo atómico recuperable."""
    def __init__(self,directory: Path):
        self.directory=directory
        self.directory.mkdir(parents=True,exist_ok=True)

    def ensure(self,ticket: Ticket):
        target=self.directory/f'{ticket.id}.pdf'
        if self._is_complete_pdf(target):
            return target
        temporary=self.directory/f'.{ticket.id}.{uuid4()}.tmp'
        try:
            self._render(ticket,temporary)
            os.chmod(temporary,0o640)
            if not self._is_complete_pdf(target):
                try:
                    os.replace(temporary,target)
                except PermissionError:
                    # Otro emisor puede publicar mientras un lector mantiene el
                    # destino abierto; Windows impide reemplazar ese archivo.
                    if not self._is_complete_pdf(target):
                        raise
        finally:
            temporary.unlink(missing_ok=True)
        return target

    @staticmethod
    def _is_complete_pdf(path):
        for attempt in range(5):
            try:
                with path.open('rb') as existing:
                    if existing.read(5)!=b'%PDF-':
                        return False
                    existing.seek(0,os.SEEK_END)
                    size=existing.tell()
                    if size<=100:
                        return False
                    existing.seek(-32,os.SEEK_END)
                    return existing.read().rstrip().endswith(b'%%EOF')
            except FileNotFoundError:
                return False
            except PermissionError:
                # Windows puede negar la apertura mientras otro proceso termina
                # un reemplazo. Un permiso denegado persistente sigue siendo error.
                if attempt==4:
                    raise
                sleep(0.01)

    @staticmethod
    def _wrap(text,font,size,width):
        lines=[]; current=''
        # Divide también una palabra excepcionalmente larga, sin desbordar el PDF.
        for word in text.split():
            if stringWidth(word,font,size)>width:
                if current:
                    lines.append(current); current=''
                fragment=''
                for char in word:
                    if fragment and stringWidth(fragment+char,font,size)>width:
                        lines.append(fragment); fragment=char
                    else:
                        fragment+=char
                current=fragment
            elif current and stringWidth(current+' '+word,font,size)>width:
                lines.append(current); current=word
            else:
                current=(current+' '+word).strip()
        if current: lines.append(current)
        return lines

    def _render(self,ticket,path):
        w,h=500,740
        paper=HexColor('#f5f6f1'); ink=HexColor('#171c19'); lime=HexColor('#d9f66f'); muted=HexColor('#687269')
        c=canvas.Canvas(str(path),pagesize=(w,h))
        c.setTitle(f'Entrada · {ticket.event_title}')
        c.setAuthor('EntradasYa')
        c.setFillColor(paper); c.rect(0,0,w,h,fill=1,stroke=0)
        c.setFillColor(ink); c.roundRect(22,h-106,w-44,84,14,fill=1,stroke=0)
        c.setFillColor(lime); c.setFont('Helvetica-Bold',24); c.drawString(42,h-66,'entradasya')
        c.setFont('Helvetica',10); c.setFillColor(paper); c.drawRightString(w-42,h-63,'TU PRÓXIMA HISTORIA')
        c.setFillColor(lime); c.roundRect(32,h-151,145,25,12,fill=1,stroke=0)
        c.setFillColor(ink); c.setFont('Helvetica-Bold',9); c.drawCentredString(104.5,h-142,'ENTRADA CONFIRMADA')
        size=27
        title_lines=self._wrap(ticket.event_title,'Helvetica-Bold',size,w-64)
        while len(title_lines)>3 and size>12:
            size-=1
            title_lines=self._wrap(ticket.event_title,'Helvetica-Bold',size,w-64)
        y=h-188
        c.setFont('Helvetica-Bold',size)
        for line in title_lines:
            c.drawString(32,y,line); y-=size+5
        date=ticket.event_date.astimezone(ZoneInfo('America/La_Paz'))
        months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
        fields=[('FECHA Y HORA',f'{date.day} de {months[date.month-1]} de {date.year} · {date:%H:%M} (Bolivia)'),
                ('LUGAR',f'{ticket.venue} · {ticket.city}'),('SECTOR',ticket.sector_name)]
        for y,(label,value) in zip([440,381,322],fields):
            c.setFillColor(muted); c.setFont('Helvetica-Bold',8); c.drawString(32,y,label); y-=16
            size=12
            lines=self._wrap(value,'Helvetica',size,w-64)
            while len(lines)>2 and size>6:
                size-=0.5; lines=self._wrap(value,'Helvetica',size,w-64)
            c.setFillColor(ink); c.setFont('Helvetica',size)
            for line in lines:
                c.drawString(32,y,line); y-=16
        # QR se mantiene fijo para asegurar un tamaño escaneable en impresión.
        qr=qrcode.QRCode(version=None,error_correction=qrcode.constants.ERROR_CORRECT_M,box_size=10,border=4)
        qr.add_data(ticket.code); qr.make(fit=True)
        image=qr.make_image(fill_color='#171c19',back_color='white')
        buffer=BytesIO(); image.save(buffer,format='PNG'); buffer.seek(0)
        c.setStrokeColor(HexColor('#d5dbd1')); c.setDash(4,4); c.line(32,277,w-32,277); c.setDash()
        c.drawImage(ImageReader(buffer),(w-172)/2,91,172,172)
        c.setFillColor(ink); c.setFont('Helvetica-Bold',9); c.drawCentredString(w/2,78,'MOSTRÁ ESTE QR EN EL INGRESO')
        c.setFillColor(muted); c.setFont('Helvetica',7); c.drawCentredString(w/2,62,ticket.code)
        c.setFont('Helvetica',8); c.drawCentredString(w/2,41,'Válida para un solo ingreso. Cuidá tu código y evitá compartirlo.')
        c.setFont('Helvetica',6); c.drawCentredString(w/2,26,f'Pedido {ticket.order_id} · Entrada {ticket.id}')
        c.showPage(); c.save()
