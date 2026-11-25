import type { StoredUser, User } from '../domain/user.js';
export interface UserRepository {
  findByEmail(email:string):Promise<StoredUser|null>;
  findById(id:string):Promise<StoredUser|null>;
  create(user:StoredUser):Promise<StoredUser>;
}
export interface PasswordHasher { hash(password:string):Promise<string>; verify(password:string,hash:string):Promise<boolean>; }
export interface TokenIssuer { sign(user:User):string; }
