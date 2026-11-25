import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AuthService } from '../../application/auth-service.js';
import { verifyToken } from '../security.js';
import { pool } from '../postgres.js';
import { errors } from './middleware.js';
const password=z.string().min(8,'Mínimo 8 caracteres').max(72,'Máximo 72 caracteres').refine(s=>Buffer.byteLength(s,'utf8')<=72,'Máximo 72 bytes');
const credentials=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(72)}).strict();
export function createApp(service:AuthService) {
  const app=express();app.disable('x-powered-by');app.use(express.json({limit:'32kb'}));
  app.get('/health',async(_req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',service:'auth'});}catch{res.status(503).json({status:'unavailable',service:'auth'});}});
  const limiter=rateLimit({windowMs:15*60*1000,limit:120,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Demasiados intentos. Volvé a intentar más tarde',code:'rate_limit'}});
  app.post('/api/auth/register',limiter,async(req,res)=>{const b=z.object({name:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254),password}).strict().parse(req.body);res.status(201).json(await service.register(b.name,b.email,b.password));});
  app.post('/api/auth/login',limiter,async(req,res)=>{const b=credentials.parse(req.body);res.json(await service.login(b.email,b.password));});
  app.get('/api/auth/me',async(req,res)=>{let id:string;try{const header=req.get('Authorization')??'';if(!header.startsWith('Bearer '))throw Error();id=verifyToken(header.slice(7));}catch{res.status(401).json({message:'Iniciá sesión para continuar',code:'unauthorized'});return;}res.json(await service.me(id));});
  app.use((_req,res)=>res.status(404).json({message:'Ruta no encontrada',code:'not_found'}));app.use(errors);return app;
}
