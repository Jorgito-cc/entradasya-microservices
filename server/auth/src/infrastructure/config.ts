import 'dotenv/config';
import { z } from 'zod';
const env = z.object({
  HOST: z.string().trim().min(1).regex(/^[a-zA-Z0-9.:-]+$/, 'Host inválido'),
  PORT: z.coerce.number().int().min(1).max(65535),
  SERVICE_KEY: z.string().min(24),
  HTTP_TIMEOUT_SECONDS: z.coerce.number().int().min(1).max(120),
  DATABASE_URL: z.string().url().refine(v => ['postgres:','postgresql:'].includes(new URL(v).protocol), 'URL PostgreSQL requerida'),
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().trim().min(1),
  JWT_AUDIENCE: z.string().trim().min(1),
}).parse(process.env);
export default env;
