import nodemailer from 'nodemailer';
import type { Mailer } from '../application/ports.js';
import config from './config.js';
export class SmtpMailer implements Mailer {
  private transport=nodemailer.createTransport({host:config.SMTP_HOST,port:config.SMTP_PORT,secure:config.SMTP_SECURE,
    auth:config.SMTP_USER?{user:config.SMTP_USER,pass:config.SMTP_PASS??''}:undefined,
    connectionTimeout:config.HTTP_TIMEOUT_SECONDS*1000,greetingTimeout:config.HTTP_TIMEOUT_SECONDS*1000,socketTimeout:config.HTTP_TIMEOUT_SECONDS*1000});
  async send(mail:Parameters<Mailer['send']>[0]){await this.transport.sendMail({from:config.SMTP_FROM,...mail});}
  async verify(){await this.transport.verify();}
}
