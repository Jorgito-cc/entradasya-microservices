export type Role = 'cliente'|'organizador'|'portero';
export interface User { id:string; name:string; email:string; role:Role; }
export interface StoredUser extends User { passwordHash:string; }
export class AuthError extends Error {
  constructor(message:string, public status:number, public code:string) { super(message); }
}
