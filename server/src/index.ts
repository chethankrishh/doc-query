import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({ path: resolve(__dirname, "../../.env") });

const port = Number(process.env.PORT ?? 4000);

void import("./app.js").then(({ app }) => {
  app.listen(port, () => {
    console.info(`Docquery API listening on http://localhost:${port}`);
  });
}).catch((error: unknown) => {
  console.error("API startup failed. Check server configuration.", error);
  process.exitCode = 1;
});
