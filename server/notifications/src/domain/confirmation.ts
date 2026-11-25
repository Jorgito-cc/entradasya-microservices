export interface Confirmation { orderId:string; email:string; name:string; eventTitle:string; quantity:number; total:number; ticketsUrl:string; }
export interface Mail { to:string; subject:string; text:string; html:string; }
export class NotificationError extends Error { constructor(message:string,public status:number,public code:string){super(message);} }
