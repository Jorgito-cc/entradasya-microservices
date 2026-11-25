import pg from 'pg';
import type { StoredUser } from '../domain/user.js';
import { AuthError } from '../domain/user.js';
import type { UserRepository } from '../application/ports.js';
import config from './config.js';
export const pool = new pg.Pool({connectionString:config.DATABASE_URL,max:10,connectionTimeoutMillis:config.HTTP_TIMEOUT_SECONDS*1000,idleTimeoutMillis:config.HTTP_TIMEOUT_SECONDS*1000});
pool.on('error',err=>console.error(JSON.stringify({time:new Date().toISOString(),level:'error',message:'Conexión PostgreSQL: '+err.message})));
export const migrate = () => pool.query(`CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY, name varchar(120) NOT NULL, email varchar(254) NOT NULL UNIQUE,
  role varchar(20) NOT NULL CHECK (role IN ('cliente','organizador','portero')),
  password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
)`);
const map=(r:Record<string,unknown>):StoredUser=>({id:String(r.id),name:String(r.name),email:String(r.email),role:r.role as StoredUser['role'],passwordHash:String(r.password_hash)});
export class PostgresUsers implements UserRepository {
  async findByEmail(email:string) { const r=await pool.query('SELECT * FROM users WHERE email=$1',[email]); return r.rows[0] ? map(r.rows[0]) : null; }
  async findById(id:string) { const r=await pool.query('SELECT * FROM users WHERE id=$1',[id]); return r.rows[0] ? map(r.rows[0]) : null; }
  async create(u:StoredUser) {
    try { const r=await pool.query('INSERT INTO users(id,name,email,role,password_hash) VALUES($1,$2,$3,$4,$5) RETURNING *',[u.id,u.name,u.email,u.role,u.passwordHash]); return map(r.rows[0]); }
    catch(e) { if ((e as {code?:string}).code==='23505') throw new AuthError('Este correo ya está registrado',409,'email_exists'); throw e; }
  }
}
