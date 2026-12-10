import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { loginController, logoutController, meController, registerController } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireClientOrigin } from "../middleware/require-client-origin.js";

export const authRouter = Router();

authRouter.use((_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
});
authRouter.use(requireClientOrigin);

const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." },
});

authRouter.post("/register", credentialLimiter, registerController);
authRouter.post("/login", credentialLimiter, loginController);
authRouter.post("/logout", requireAuth, logoutController);
authRouter.get("/me", requireAuth, meController);
