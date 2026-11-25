export type Role = "cliente" | "organizador" | "portero";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface Session {
  token: string;
  user: User;
}
export interface AuthRepository {
  login(email: string, password: string): Promise<Session>;
  register(name: string, email: string, password: string): Promise<Session>;
  me(): Promise<User>;
}
