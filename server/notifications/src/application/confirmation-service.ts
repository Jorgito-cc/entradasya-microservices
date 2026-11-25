import type { Confirmation } from '../domain/confirmation.js';
import { NotificationError } from '../domain/confirmation.js';
import type { Mailer } from './ports.js';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export class ConfirmationService {
  private sent=new Map<string,{payload:string;task:Promise<void>}>();
  constructor(private mailer:Mailer,private webUrl:string){}
  async confirm(c:Confirmation) {
    const payload=JSON.stringify(c);const prior=this.sent.get(c.orderId);
    if(prior){if(prior.payload!==payload)throw new NotificationError('La confirmación no coincide con la enviada',409,'idempotency_conflict');await prior.task;return {sent:true};}
    const url=new URL(c.ticketsUrl,this.webUrl);
    if(url.origin!==new URL(this.webUrl).origin||!['http:','https:'].includes(url.protocol))throw new NotificationError('El enlace debe pertenecer al sitio de EntradasYa',400,'invalid_link');
    const money=new Intl.NumberFormat('es-BO',{style:'currency',currency:'BOB'}).format(c.total);
    const task=this.mailer.send({to:c.email,subject:`Tus entradas para ${c.eventTitle} · EntradasYa`,text:`Hola ${c.name}, tu compra está confirmada. ${c.quantity} entrada(s) para ${c.eventTitle}. Total: ${money}. Descargá tus entradas: ${url.href}. Orden: ${c.orderId}`,
      html:`<!doctype html><html lang="es"><body style="margin:0;background:#f5f6f1;font-family:Arial,sans-serif;color:#171c19"><div style="max-width:580px;margin:32px auto;padding:36px;background:white;border-radius:20px"><p style="font-size:22px;font-weight:bold">Entradas<span style="background:#d9f66f;padding:4px">Ya</span></p><h1>¡Tus entradas están listas!</h1><p>Hola ${escape(c.name)}, confirmamos tu compra para <strong>${escape(c.eventTitle)}</strong>.</p><p>${c.quantity} entrada(s) · <strong>${escape(money)}</strong></p><p style="margin:32px 0"><a href="${escape(url.href)}" style="background:#d9f66f;color:#171c19;padding:16px 22px;text-decoration:none;border-radius:10px;font-weight:bold">Ver compra y descargar entradas</a></p><p>Mostrá el código QR de cada entrada al ingresar. Cada código permite un solo acceso.</p><p style="font-size:12px;color:#555">Compra ${escape(c.orderId)} · Este correo corresponde a una demostración local de EntradasYa.</p></div></body></html>`});
    this.sent.set(c.orderId,{payload,task});
    try{await task;}catch(e){this.sent.delete(c.orderId);throw new NotificationError('No se pudo enviar el correo',503,'smtp_unavailable');}
    // Local deduplication is bounded; durable delivery state belongs to orders.
    if(this.sent.size>10000)this.sent.delete(this.sent.keys().next().value!);
    return {sent:true};
  }
  health(){return this.mailer.verify();}
}
