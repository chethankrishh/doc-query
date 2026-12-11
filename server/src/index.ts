import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({ path: resolve(__dirname, "../../.env") });

const port = Number(process.env.PORT ?? 4000);

void import("./app.js").then(({ app }) => {
  app.listen(port, () => {
    console.info(`Docquery API listening on http://localhost:${port}`);
  });
  void import("./services/file-storage.service.js").then(({ processFileDeletionQueue }) => {
    const retryCleanup = () => {
      void processFileDeletionQueue().catch((error: unknown) => {
        console.warn("Private-file cleanup is waiting for a database connection.", error instanceof Error ? error.name : "Unknown error");
      });
    };
    retryCleanup();
    const cleanupTimer = setInterval(retryCleanup, 60_000);
    cleanupTimer.unref();
  });
}).catch((error: unknown) => {
  console.error("API startup failed. Check server configuration.", error);
  process.exitCode = 1;
});
