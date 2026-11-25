import { createEventService } from "./application/eventService";
import { eventRepository } from "./infrastructure/eventRepository";
export const eventService = createEventService(eventRepository);
