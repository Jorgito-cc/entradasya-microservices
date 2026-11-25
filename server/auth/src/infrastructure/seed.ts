import { pool } from './postgres.js';
import { passwords } from './security.js';
export async function seed() {
  const users=[
    ['11111111-1111-4111-8111-111111111111','Jorge Cliente','cliente@entradasya.test','cliente','Cliente123!'],
    ['22222222-2222-4222-8222-222222222222','Equipo EntradasYa','organizador@entradasya.test','organizador','Organizador123!'],
    ['33333333-3333-4333-8333-333333333333','Control de acceso','portero@entradasya.test','portero','Portero123!'],
  ];
  for (const [id,name,email,role,password] of users) {
    const exists=await pool.query('SELECT id FROM users WHERE email=$1',[email]);
    if (!exists.rowCount) await pool.query('INSERT INTO users(id,name,email,role,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[id,name,email,role,await passwords.hash(password!)]);
  }
}
