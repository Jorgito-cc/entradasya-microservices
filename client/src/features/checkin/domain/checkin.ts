import type { Ticket } from "../../tickets/domain/ticket";
export interface Entry {
  id: string;
  ticketId: string;
  eventId: string;
  porterId: string;
  enteredAt: string;
  eventTitle?: string;
  code?: string;
}
export interface CheckinResult {
  allowed: boolean;
  reason: "permitido" | "invalido" | "otro_evento" | "ya_utilizada";
  firstEntryAt?: string;
  entry?: Entry;
  ticket?: Ticket;
}
export interface CheckinStats {
  count: number;
  entries: Entry[];
}
export interface CheckinRepository {
  validate(eventId: string, code: string): Promise<CheckinResult>;
  stats(eventId: string): Promise<CheckinStats>;
}
