import 'dotenv/config';
import { z } from 'zod';
const env = z.object({
  HOST: z.string().trim().min(1).regex(/^[a-zA-Z0-9.:-]+$/, 'Host inválido'),
  PORT: z.coerce.number().int().min(1).max(65535),
  SERVICE_KEY: z.string().min(24),
  HTTP_TIMEOUT_SECONDS: z.coerce.number().int().min(1).max(120),
  SMTP_HOST: z.string().trim().min(1).regex(/^[a-zA-Z0-9.:-]+$/, 'Host inválido'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_FROM: z.string().trim().min(1).max(320).refine(v => /^(?:[^\s<>\r\n]+@[^\s<>\r\n]+|[^<>\r\n]+<[^\s<>\r\n]+@[^\s<>\r\n]+>)$/.test(v), 'Remitente inválido'),
  SMTP_USER: z.string(),
  SMTP_PASS: z.string(),
  SMTP_SECURE: z.enum(['true','false']).transform(v=>v==='true'),
  WEB_URL: z.string().url().refine(v => ['http:','https:'].includes(new URL(v).protocol), 'URL HTTP requerida'),
}).parse(process.env);
export default env;
