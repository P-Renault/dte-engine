export interface IntegrationAuthorization {
  integrationId: string;
  companyId: string;
  productCode: string;
  taxProfileId: string;
  operation: string;
}

interface ProductIntegrationRow {
  id: string;
  company_id: string;
  product_code: string;
  status: string;
  allowed_operations: string[];
  revoked_at: string | null;
}

interface IntegrationTaxProfileRow {
  id: string;
  company_id: string;
  product_integration_id: string;
  tax_profile_id: string;
  status: string;
}

export class IntegrationAuthError extends Error {
  constructor(
    public readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "CONFIGURATION_ERROR" |
      "AUTH_SERVICE_ERROR",
    message: string,
    public readonly httpStatus: number,
  ) {
    super(message);
    this.name = "IntegrationAuthError";
  }
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    throw new IntegrationAuthError(
      "CONFIGURATION_ERROR",
      `Missing server configuration: ${name}`,
      500,
    );
  }
  return value;
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function serviceHeaders(serviceKey: string): Headers {
  return new Headers({
    apikey: serviceKey,
    authorization: `Bearer ${serviceKey}`,
    "content-type": "application/json",
    accept: "application/json",
  });
}

async function supabaseRest<T>(
  baseUrl: string,
  serviceKey: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = serviceHeaders(serviceKey);
  new Headers(init.headers).forEach((value, key) => headers.set(key, value));

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new IntegrationAuthError(
      "AUTH_SERVICE_ERROR",
      "Authentication service temporarily unavailable.",
      503,
    );
  }

  if (!response.ok) {
    // Do not forward PostgREST/database details to the consuming product.
    throw new IntegrationAuthError(
      "AUTH_SERVICE_ERROR",
      "Could not validate integration credentials.",
      503,
    );
  }

  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

/**
 * Authenticates a server-to-server product request and authorizes one
 * operation against one tax profile. Call this inside each protected DTE
 * Edge Function; do not use a separate check-then-act endpoint.
 *
 * The raw API key is never persisted or logged. The company ID is resolved
 * from the integration record, not trusted from request input.
 */
export async function authorizeProductIntegration(
  request: Request,
  operation: string,
  taxProfileId: string,
): Promise<IntegrationAuthorization> {
  const rawKey = request.headers.get("x-dte-api-key")?.trim();
  if (!rawKey || rawKey.length < 32 || rawKey.length > 256) {
    throw new IntegrationAuthError(
      "UNAUTHORIZED",
      "Missing or invalid integration credentials.",
      401,
    );
  }

  if (!operation || operation.length > 100 || !taxProfileId) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "A valid operation and tax profile are required.",
      400,
    );
  }

  const baseUrl = requiredEnv("PROJECT_URL").replace(/\/+$/, "");
  const serviceKey = requiredEnv("PROJECT_SERVICE_ROLE_KEY");
  const keyHash = await sha256Hex(rawKey);

  const integrationQuery = new URLSearchParams({
    select: "id,company_id,product_code,status,allowed_operations,revoked_at",
    integration_key_hash: `eq.${keyHash}`,
    limit: "1",
  });

  const integrations = await supabaseRest<ProductIntegrationRow[]>(
    baseUrl,
    serviceKey,
    `product_integrations?${integrationQuery.toString()}`,
  );

  const integration = integrations[0];
  if (
    !integration ||
    integration.status !== "active" ||
    integration.revoked_at !== null
  ) {
    throw new IntegrationAuthError(
      "UNAUTHORIZED",
      "Integration credentials are invalid or inactive.",
      401,
    );
  }

  if (!integration.allowed_operations.includes(operation)) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "This integration is not authorized for the requested operation.",
      403,
    );
  }

  const relationQuery = new URLSearchParams({
    select: "id,company_id,product_integration_id,tax_profile_id,status",
    product_integration_id: `eq.${integration.id}`,
    company_id: `eq.${integration.company_id}`,
    tax_profile_id: `eq.${taxProfileId}`,
    status: "eq.active",
    limit: "1",
  });

  const relations = await supabaseRest<IntegrationTaxProfileRow[]>(
    baseUrl,
    serviceKey,
    `product_integration_tax_profiles?${relationQuery.toString()}`,
  );

  if (!relations[0]) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "This integration is not authorized for the requested tax profile.",
      403,
    );
  }

  // Update usage only after both credential and tax-profile authorization pass.
  // Protected DTE operations must still call this helper themselves so that
  // revocation is checked on every request.
  const updateQuery = new URLSearchParams({
    id: `eq.${integration.id}`,
    status: "eq.active",
    revoked_at: "is.null",
  });

  await supabaseRest<unknown>(
    baseUrl,
    serviceKey,
    `product_integrations?${updateQuery.toString()}`,
    {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ last_used_at: new Date().toISOString() }),
    },
  );

  return {
    integrationId: integration.id,
    companyId: integration.company_id,
    productCode: integration.product_code,
    taxProfileId,
    operation,
  };
}
