import {
  authenticateProductIntegration,
  IntegrationAuthError,
  listAuthorizedTaxProfiles,
} from "../../../src/shared/http/auth/integration-auth.ts";
import { jsonResponse } from "../../../src/shared/http/json-response.ts";

Deno.serve(async (request: Request) => {
  if (request.method !== "GET") {
    return jsonResponse(
      { error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } },
      405,
      { allow: "GET" },
    );
  }

  try {
    // dte:read is included in the initial allowed_operations default.
    const integration = await authenticateProductIntegration(
      request,
      "dte:read",
    );
    const taxProfiles = await listAuthorizedTaxProfiles(integration);

    return jsonResponse({
      data: {
        integration: {
          id: integration.integrationId,
          productCode: integration.productCode,
        },
        taxProfiles,
      },
    });
  } catch (error) {
    if (error instanceof IntegrationAuthError) {
      return jsonResponse(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        error.httpStatus,
      );
    }

    // Do not return internal exception details or credentials.
    return jsonResponse(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
        },
      },
      500,
    );
  }
});
