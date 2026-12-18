import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";

const OPENAPI_URL = "/docs/openapi.yaml";

// Read once at start. A change to the file needs a restart.
const openapiYaml = readFileSync(
  new URL("../../docs/openapi.yaml", import.meta.url),
  "utf8",
);

export const docsRouter = Router();

// Before the Swagger UI static files, so the raw file wins on its path.
docsRouter.get("/openapi.yaml", (_req, res) => {
  res.type("application/yaml").send(openapiYaml);
});
docsRouter.use(
  swaggerUi.serve,
  swaggerUi.setup(null, { swaggerUrl: OPENAPI_URL }),
);
