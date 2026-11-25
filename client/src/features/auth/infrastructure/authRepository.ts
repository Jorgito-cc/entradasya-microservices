import type { AuthRepository } from "../domain/auth";
import { request, jsonBody } from "../../../shared/infrastructure/http";
export const authRepository: AuthRepository = {
  login: (email, password) =>
    request("/api/auth/login", {
      method: "POST",
      body: jsonBody({ email, password }),
    }),
  register: (name, email, password) =>
    request("/api/auth/register", {
      method: "POST",
      body: jsonBody({ name, email, password }),
    }),
  me: () => request("/api/auth/me"),
};
