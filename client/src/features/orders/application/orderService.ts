import type { OrderRepository, OrderInput } from "../domain/order";
export const createOrderService = (repository: OrderRepository) => ({
  list: () => repository.list(),
  get: (id: string) => repository.get(id),
  create: (input: OrderInput, key: string) => {
    if (input.quantity < 1 || input.quantity > 6)
      throw new Error("Podés comprar entre 1 y 6 entradas por compra.");
    return repository.create(input, key);
  },
  retry: (id: string) => repository.retry(id),
  sales: (id: string) => repository.sales(id),
});
