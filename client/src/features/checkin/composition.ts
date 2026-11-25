import { createCheckinService } from "./application/checkinService";
import { checkinRepository } from "./infrastructure/checkinRepository";
export const checkinService = createCheckinService(checkinRepository);
