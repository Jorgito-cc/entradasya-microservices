import express from 'express';
import { z } from 'zod';
import type { ConfirmationService } from '../../application/confirmation-service.js';
import { errors, internalOnly } from './middleware.js';
const body=z.object({orderId:z.string().uuid(),email:z.string().email().max(254),name:z.string().min(1).max(120),eventTitle:z.string().min(1).max(250),quantity:z.number().int().min(1).max(6),total:z.number().finite().nonnegative(),ticketsUrl:z.string().min(1).max(2048)}).strict();
export function createApp(service:ConfirmationService){
 const app=express();app.disable('x-powered-by');app.use(express.json({limit:'32kb'}));
 app.get('/health',async(_req,res)=>{try{await service.health();res.json({status:'ok',service:'notifications'});}catch{res.status(503).json({status:'unavailable',service:'notifications'});}});
 app.post('/internal/notifications/confirmation',internalOnly,async(req,res)=>res.json(await service.confirm(body.parse(req.body))));
 app.use((_req,res)=>res.status(404).json({message:'Ruta no encontrada',code:'not_found'}));app.use(errors);return app;
}
