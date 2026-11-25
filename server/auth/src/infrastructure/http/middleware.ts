import { timingSafeEqual } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { z } from 'zod';
import config from '../config.js';
export const log = (level: string, message: string) => console.log(JSON.stringify({time:new Date().toISOString(),level,message}));
export const internalOnly: RequestHandler = (req,res,next) => {
  const key = Buffer.from(req.get('X-Service-Key') ?? '');
  const expected = Buffer.from(config.SERVICE_KEY);
  if (key.length !== expected.length || !timingSafeEqual(key,expected)) { res.status(401).json({message:'Acceso interno no autorizado',code:'unauthorized'}); return; }
  next();
};
export const errors: ErrorRequestHandler = (err,_req,res,_next) => {
  if (err instanceof z.ZodError) { res.status(400).json({message:err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '),code:'validation'}); return; }
  if (err instanceof SyntaxError && 'body' in err) { res.status(400).json({message:'JSON inválido',code:'validation'}); return; }
  const status = Number(err.status) || 500;
  if (status >= 500) log('error',err.message ?? 'Error interno');
  res.status(status).json({message:status >= 500 ? (status===503 ? 'Servicio temporalmente no disponible' : 'Error interno del servidor') : err.message,code:err.code ?? 'internal_error'});
};
