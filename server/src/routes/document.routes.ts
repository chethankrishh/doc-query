import { Router } from "express";
import { listDocumentsController } from "../controllers/document.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireClientOrigin } from "../middleware/require-client-origin.js";

export const documentRouter = Router();

documentRouter.use(requireAuth);
documentRouter.use(requireClientOrigin);
documentRouter.get("/", listDocumentsController);
