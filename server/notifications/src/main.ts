import config from './infrastructure/config.js';
import { SmtpMailer } from './infrastructure/smtp.js';
import { ConfirmationService } from './application/confirmation-service.js';
import { createApp } from './infrastructure/http/app.js';
import { log } from './infrastructure/http/middleware.js';
const server=createApp(new ConfirmationService(new SmtpMailer(),config.WEB_URL)).listen(config.PORT,config.HOST,()=>log('info',`notifications escuchando en http://${config.HOST}:${config.PORT}`));
const timeoutMs=config.HTTP_TIMEOUT_SECONDS*1000;server.requestTimeout=timeoutMs;server.headersTimeout=timeoutMs;server.timeout=timeoutMs;server.keepAliveTimeout=timeoutMs;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
