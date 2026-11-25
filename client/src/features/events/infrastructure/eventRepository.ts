import type { EventRepository, EventItem } from "../domain/event";
import { request, jsonBody } from "../../../shared/infrastructure/http";
export const eventRepository: EventRepository = {
  list: async (filters = {}) =>
    (
      await request<{ items: EventItem[] }>(
        "/api/events?" +
          new URLSearchParams(
            Object.entries(filters).filter(([, v]) => !!v) as [
              string,
              string,
            ][],
          ),
      )
    ).items,
  get: (id) => request("/api/events/" + id),
  mine: async () =>
    (await request<{ items: EventItem[] }>("/api/events/mine")).items,
  save: (input, id) =>
    request("/api/events" + (id ? "/" + id : ""), {
      method: id ? "PUT" : "POST",
      body: jsonBody(input),
    }),
  status: (id, status) =>
    request("/api/events/" + id + "/status", {
      method: "PATCH",
      body: jsonBody({ status }),
    }),
};
