import type { TicketRepository, Ticket } from "../domain/ticket";
import { request } from "../../../shared/infrastructure/http";
export const ticketRepository: TicketRepository = {
  list: async () => (await request<{ items: Ticket[] }>("/api/tickets")).items,
  get: (id) => request("/api/tickets/" + id),
  pdf: (id) => request("/api/tickets/" + id + "/pdf"),
};
