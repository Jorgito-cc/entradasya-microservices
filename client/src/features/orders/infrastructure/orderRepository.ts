import type { OrderRepository, Order } from "../domain/order";
import { request, jsonBody } from "../../../shared/infrastructure/http";
export const orderRepository: OrderRepository = {
  list: async () => (await request<{ items: Order[] }>("/api/orders")).items,
  get: (id) => request("/api/orders/" + id),
  create: (input, key) =>
    request("/api/orders", {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: jsonBody(input),
    }),
  retry: (id) => request("/api/orders/" + id + "/retry", { method: "POST" }),
  sales: (id) => request("/api/orders/sales?eventId=" + encodeURIComponent(id)),
};
