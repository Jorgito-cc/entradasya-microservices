import { randomUUID } from 'node:crypto';
import { AuthError, type User, type StoredUser } from '../domain/user.js';
import type { PasswordHasher, TokenIssuer, UserRepository } from './ports.js';
export const publicUser = ({id,name,email,role}:StoredUser):User => ({id,name,email,role});
export class AuthService {
  constructor(private users:UserRepository,private passwords:PasswordHasher,private tokens:TokenIssuer) {}
  private session(user:StoredUser) { const safe=publicUser(user); return {token:this.tokens.sign(safe),user:safe}; }
  async register(name:string,email:string,password:string) {
    const normalized=email.trim().toLowerCase();
    if (await this.users.findByEmail(normalized)) throw new AuthError('Este correo ya está registrado',409,'email_exists');
    const user = await this.users.create({id:randomUUID(),name:name.trim(),email:normalized,role:'cliente',passwordHash:await this.passwords.hash(password)});
    return this.session(user);
  }
  async login(email:string,password:string) {
    const user=await this.users.findByEmail(email.trim().toLowerCase());
    // Also execute bcrypt for unknown users to avoid a cheap account-existence timing signal.
    const fallback='$2b$12$kV8M3zQKxHgXb7t2Q7A2fO2Z9csSUQKXRuYfE9dTt0g4iT8gkLw6a';
    const valid=await this.passwords.verify(password,user?.passwordHash ?? fallback);
    if (!user || !valid) throw new AuthError('Correo o contraseña incorrectos',401,'invalid_credentials');
    return this.session(user);
  }
  async me(id:string) { const user=await this.users.findById(id); if (!user) throw new AuthError('La sesión ya no es válida',401,'invalid_session'); return publicUser(user); }
}
