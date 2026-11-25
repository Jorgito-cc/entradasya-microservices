import type { CheckinRepository } from "../domain/checkin";
import { request, jsonBody } from "../../../shared/infrastructure/http";
export const checkinRepository: CheckinRepository = {
  validate: (eventId, code) =>
    request("/api/checkin", {
      method: "POST",
      body: jsonBody({ eventId, code }),
    }),
  stats: (eventId) =>
    request("/api/checkin/stats?eventId=" + encodeURIComponent(eventId)),
};
