export type Category = "Conciertos" | "Deportes" | "Ferias" | "Charlas";
export type EventStatus = "borrador" | "publicado" | "cancelado";
export interface Sector {
  id: string;
  name: string;
  price: number;
  capacity: number;
  available: number;
}
export interface EventItem {
  id: string;
  title: string;
  description: string;
  date: string;
  venue: string;
  city: string;
  category: Category;
  imageUrl: string;
  status: EventStatus;
  organizerId: string;
  sectors: Sector[];
}
export interface EventInput {
  title: string;
  description: string;
  date: string;
  venue: string;
  city: string;
  category: Category;
  imageUrl: string;
  status: EventStatus;
  sectors: { id?: string; name: string; price: number; capacity: number }[];
}
export interface EventFilters {
  search?: string;
  category?: string;
  city?: string;
}
export interface EventRepository {
  list(filters?: EventFilters): Promise<EventItem[]>;
  get(id: string): Promise<EventItem>;
  mine(): Promise<EventItem[]>;
  save(input: EventInput, id?: string): Promise<EventItem>;
  status(id: string, status: EventStatus): Promise<EventItem>;
}
