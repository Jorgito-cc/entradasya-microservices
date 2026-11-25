import type {
  EventRepository,
  EventInput,
  EventFilters,
  EventStatus,
} from "../domain/event";
export const createEventService = (repository: EventRepository) => ({
  list: (filters?: EventFilters) => repository.list(filters),
  get: (id: string) => repository.get(id),
  mine: () => repository.mine(),
  save: (input: EventInput, id?: string) => repository.save(input, id),
  status: (id: string, status: EventStatus) => repository.status(id, status),
});
