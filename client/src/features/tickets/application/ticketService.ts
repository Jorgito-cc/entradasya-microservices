import type { TicketRepository } from "../domain/ticket";
export const createTicketService = (repository: TicketRepository) => ({
  list: () => repository.list(),
  get: (id: string) => repository.get(id),
  download: async (id: string) => {
    const blob = await repository.pdf(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "EntradasYa-" + id.slice(0, 8) + ".pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
});
