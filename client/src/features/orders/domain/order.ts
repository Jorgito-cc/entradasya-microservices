import type { Ticket } from "../../tickets/domain/ticket";
export type OrderStatus = "pendiente" | "pagada" | "rechazada" | "cancelada";
export interface Order {
  id: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  venue: string;
  city: string;
  imageUrl: string;
  sectorId: string;
  sectorName: string;
  quantity: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  notificationSent: boolean;
  deliveryPending?: boolean;
  failureReason?: string | null;
  tickets: Ticket[];
}
export interface OrderInput {
  eventId: string;
  sectorId: string;
  quantity: number;
  cardLast4: string;
}
export interface Sales {
  sold: number;
  revenue: number;
  sectors: {
    sectorId: string;
    sectorName: string;
    sold: number;
    revenue: number;
  }[];
  orders: Order[];
}
export interface OrderRepository {
  list(): Promise<Order[]>;
  get(id: string): Promise<Order>;
  create(input: OrderInput, key: string): Promise<Order>;
  retry(id: string): Promise<Order>;
  sales(eventId: string): Promise<Sales>;
}
