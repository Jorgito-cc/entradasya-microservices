import { createAuthService } from "./application/authService";
import { authRepository } from "./infrastructure/authRepository";
export const authService = createAuthService(authRepository);
