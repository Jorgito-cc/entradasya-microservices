import { createOrderService } from "./application/orderService";
import { orderRepository } from "./infrastructure/orderRepository";
export const orderService = createOrderService(orderRepository);
