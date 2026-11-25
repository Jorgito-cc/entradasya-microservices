import type { CheckinRepository } from "../domain/checkin";
export const createCheckinService = (repository: CheckinRepository) => ({
  validate: (eventId: string, code: string) =>
    repository.validate(eventId, code.trim()),
  stats: (eventId: string) => repository.stats(eventId),
});
