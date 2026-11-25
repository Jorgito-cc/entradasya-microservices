import type { AuthRepository } from "../domain/auth";
export const createAuthService = (repository: AuthRepository) => ({
  login: (email: string, password: string) =>
    repository.login(email.trim().toLowerCase(), password),
  register: (name: string, email: string, password: string) =>
    repository.register(name.trim(), email.trim().toLowerCase(), password),
  me: () => repository.me(),
});
