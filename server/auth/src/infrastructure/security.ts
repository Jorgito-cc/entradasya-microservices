import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { PasswordHasher, TokenIssuer } from '../application/ports.js';
import type { User } from '../domain/user.js';
import config from './config.js';
export const passwords:PasswordHasher={hash:(p)=>bcrypt.hash(p,12),verify:(p,h)=>bcrypt.compare(p,h)};
export const tokens:TokenIssuer={sign:(user:User)=>jwt.sign({role:user.role,name:user.name,email:user.email},config.JWT_SECRET,{algorithm:'HS256',issuer:config.JWT_ISSUER,audience:config.JWT_AUDIENCE,subject:user.id,expiresIn:'8h'})};
export function verifyToken(token:string):string {
  const claims=jwt.verify(token,config.JWT_SECRET,{algorithms:['HS256'],issuer:config.JWT_ISSUER,audience:config.JWT_AUDIENCE});
  if (typeof claims==='string' || !claims.sub || !['cliente','organizador','portero'].includes(claims.role)) throw new Error('Token inválido');
  return claims.sub;
}
