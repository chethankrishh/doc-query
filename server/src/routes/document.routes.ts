import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import {
  deleteDocumentController,
  listDocumentsController,
  replaceDocumentController,
  uploadDocumentController,
} from "../controllers/document.controller.js";
import { requireAuth } from "../middleware/require-auth.js";
import { requireClientOrigin } from "../middleware/require-client-origin.js";
import { HttpError } from "../utils/http-error.js";

export const documentRouter = Router();

documentRouter.use(requireAuth);
documentRouter.use(requireClientOrigin);

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1, fields: 0, parts: 1 },
  fileFilter: (_request, file, callback) => {
    if (file.mimetype !== "application/pdf" && file.mimetype !== "application/octet-stream") {
      callback(new HttpError(415, "Only PDF files are supported."));
      return;
    }
    callback(null, true);
  },
});

documentRouter.get("/", listDocumentsController);
documentRouter.post("/", pdfUpload.single("file"), uploadDocumentController);
documentRouter.put("/:documentId/file", pdfUpload.single("file"), replaceDocumentController);
documentRouter.delete("/:documentId", deleteDocumentController);
