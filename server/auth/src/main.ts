import config from './infrastructure/config.js';
import { migrate, pool, PostgresUsers } from './infrastructure/postgres.js';
import { seed } from './infrastructure/seed.js';
import { passwords, tokens } from './infrastructure/security.js';
import { AuthService } from './application/auth-service.js';
import { createApp } from './infrastructure/http/app.js';
import { log } from './infrastructure/http/middleware.js';
try {
  await migrate();await seed();
  const server=createApp(new AuthService(new PostgresUsers(),passwords,tokens)).listen(config.PORT,config.HOST,()=>log('info',`auth escuchando en http://${config.HOST}:${config.PORT}`));
const timeoutMs=config.HTTP_TIMEOUT_SECONDS*1000;server.requestTimeout=timeoutMs;server.headersTimeout=timeoutMs;server.timeout=timeoutMs;server.keepAliveTimeout=timeoutMs;
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{void pool.end().then(()=>process.exit(0));}));
} catch(err) { log('error',(err as Error).message); await pool.end();process.exit(1); }
