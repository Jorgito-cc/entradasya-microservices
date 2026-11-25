import type { Mail } from '../domain/confirmation.js';
export interface Mailer { send(mail:Mail):Promise<void>; verify():Promise<void>; }
