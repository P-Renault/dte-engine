import { jsonResponse } from "../../../src/shared/http/json-response.ts";

Deno.serve((request: Request) => {
  if (request.method !== "GET") {
    return jsonResponse(
      { error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } },
      405,
      { allow: "GET" },
    );
  }

  return jsonResponse({
    service: "nuvora-dte-engine",
    status: "ok",
    stage: "bootstrap",
    timestamp: new Date().toISOString(),
  });
});
