import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { askController, deleteConversationController, getConversationController, listConversationsController } from "../controllers/chat.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireClientOrigin } from "../middleware/require-client-origin.js";

export const chatRouter = Router();

chatRouter.use(requireAuth);
chatRouter.use(requireClientOrigin);
const askLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (request) => request.auth!.userId,
  message: { error: "Too many chat requests. Please wait and try again later." },
});
chatRouter.get("/conversations", listConversationsController);
chatRouter.get("/conversations/:conversationId", getConversationController);
chatRouter.delete("/conversations/:conversationId", deleteConversationController);
chatRouter.post("/", askLimiter, askController);
