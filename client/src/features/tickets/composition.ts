import { createTicketService } from "./application/ticketService";
import { ticketRepository } from "./infrastructure/ticketRepository";
export const ticketService = createTicketService(ticketRepository);
