import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfirmationService } from './confirmation-service.js';
import type { Mail } from '../domain/confirmation.js';
const confirmation={orderId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'ana@example.test',name:'<script>Ana</script>',eventTitle:'Música & danza',quantity:2,total:180,ticketsUrl:'/compras/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
test('correo escapa HTML, enlaza compra y deduplica solicitudes concurrentes',async()=>{
 const mails:Mail[]=[];const s=new ConfirmationService({send:async m=>{mails.push(m);},verify:async()=>{}},'http://127.0.0.1:5173');
 await Promise.all(Array.from({length:20},()=>s.confirm(confirmation)));
 assert.equal(mails.length,1);assert.match(mails[0]!.html,/&lt;script&gt;/);assert.doesNotMatch(mails[0]!.html,/<script>/);assert.match(mails[0]!.html,/http:\/\/127.0.0.1:5173\/compras\//);assert.match(mails[0]!.text,/180/);
 await assert.rejects(s.confirm({...confirmation,total:181}),{status:409});
});
test('un fallo SMTP admite reintento y un enlace ajeno es rechazado',async()=>{
 let attempts=0;const s=new ConfirmationService({send:async()=>{if(++attempts===1)throw Error('offline');},verify:async()=>{}},'http://127.0.0.1:5173');
 await assert.rejects(s.confirm(confirmation),{status:503});assert.deepEqual(await s.confirm(confirmation),{sent:true});assert.equal(attempts,2);
 await assert.rejects(s.confirm({...confirmation,orderId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',ticketsUrl:'https://evil.example/'}),{status:400});
});
