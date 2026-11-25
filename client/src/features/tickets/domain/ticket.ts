export interface Ticket {
  id: string;
  orderId: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  venue: string;
  city: string;
  sectorName: string;
  code: string;
  createdAt: string;
}
export interface TicketRepository {
  list(): Promise<Ticket[]>;
  get(id: string): Promise<Ticket>;
  pdf(id: string): Promise<Blob>;
}
