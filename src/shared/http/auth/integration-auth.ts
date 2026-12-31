export interface IntegrationIdentity {
  integrationId: string;
  companyId: string;
  productCode: string;
  operation: string;
}

export interface IntegrationAuthorization extends IntegrationIdentity {
  taxProfileId: string;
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

export interface AuthorizedTaxProfile {
  id: string;
  issuerRut: string;
  legalName: string;
  siiEnvironment: string;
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
    // Never expose PostgREST/database details to the consuming product.
    throw new IntegrationAuthError(
      "AUTH_SERVICE_ERROR",
      "Could not validate integration credentials or permissions.",
      503,
    );
  }

  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

function supabaseConfig(): { baseUrl: string; serviceKey: string } {
  return {
    baseUrl: requiredEnv("PROJECT_URL").replace(/\/+$/, ""),
    serviceKey: requiredEnv("PROJECT_SERVICE_ROLE_KEY"),
  };
}

async function touchIntegration(
  baseUrl: string,
  serviceKey: string,
  integrationId: string,
): Promise<void> {
  const query = new URLSearchParams({
    id: `eq.${integrationId}`,
    status: "eq.active",
    revoked_at: "is.null",
  });
  await supabaseRest<unknown>(
    baseUrl,
    serviceKey,
    `product_integrations?${query.toString()}`,
    {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify({ last_used_at: new Date().toISOString() }),
    },
  );
}

/**
 * Authenticates a server-to-server product request.
 * The company is resolved from the integration record, never from request input.
 */
export async function authenticateProductIntegration(
  request: Request,
  operation: string,
): Promise<IntegrationIdentity> {
  const rawKey = request.headers.get("x-dte-api-key")?.trim();
  if (!rawKey || rawKey.length < 32 || rawKey.length > 256) {
    throw new IntegrationAuthError(
      "UNAUTHORIZED",
      "Missing or invalid integration credentials.",
      401,
    );
  }

  if (!operation || operation.length > 100) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "A valid operation is required.",
      400,
    );
  }

  const { baseUrl, serviceKey } = supabaseConfig();
  const keyHash = await sha256Hex(rawKey);
  const query = new URLSearchParams({
    select: "id,company_id,product_code,status,allowed_operations,revoked_at",
    integration_key_hash: `eq.${keyHash}`,
    limit: "1",
  });

  const integrations = await supabaseRest<ProductIntegrationRow[]>(
    baseUrl,
    serviceKey,
    `product_integrations?${query.toString()}`,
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

  if (!integration.allowed_operations?.includes(operation)) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "This integration is not authorized for the requested operation.",
      403,
    );
  }

  await touchIntegration(baseUrl, serviceKey, integration.id);

  return {
    integrationId: integration.id,
    companyId: integration.company_id,
    productCode: integration.product_code,
    operation,
  };
}

/**
 * Authenticates and authorizes one operation against one tax profile.
 * Call this inside every protected DTE operation, not as a separate
 * check-then-act request.
 */
export async function authorizeProductIntegration(
  request: Request,
  operation: string,
  taxProfileId: string,
): Promise<IntegrationAuthorization> {
  if (!taxProfileId) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "A tax profile is required.",
      400,
    );
  }

  const identity = await authenticateProductIntegration(request, operation);
  const { baseUrl, serviceKey } = supabaseConfig();
  const query = new URLSearchParams({
    select: "id,company_id,product_integration_id,tax_profile_id,status",
    product_integration_id: `eq.${identity.integrationId}`,
    company_id: `eq.${identity.companyId}`,
    tax_profile_id: `eq.${taxProfileId}`,
    status: "eq.active",
    limit: "1",
  });

  const relations = await supabaseRest<IntegrationTaxProfileRow[]>(
    baseUrl,
    serviceKey,
    `product_integration_tax_profiles?${query.toString()}`,
  );

  if (!relations[0]) {
    throw new IntegrationAuthError(
      "FORBIDDEN",
      "This integration is not authorized for the requested tax profile.",
      403,
    );
  }

  return { ...identity, taxProfileId };
}

/**
 * Returns only active tax profiles explicitly linked to this integration.
 * Profile fields are read server-side; no client-supplied company ID is used.
 */
export async function listAuthorizedTaxProfiles(
  identity: IntegrationIdentity,
): Promise<AuthorizedTaxProfile[]> {
  const { baseUrl, serviceKey } = supabaseConfig();
  const relationQuery = new URLSearchParams({
    select: "tax_profile_id",
    product_integration_id: `eq.${identity.integrationId}`,
    company_id: `eq.${identity.companyId}`,
    status: "eq.active",
  });

  const relations = await supabaseRest<Array<{ tax_profile_id: string }>>(
    baseUrl,
    serviceKey,
    `product_integration_tax_profiles?${relationQuery.toString()}`,
  );
  const ids = [...new Set(relations.map((row) => row.tax_profile_id))];
  if (ids.length === 0) return [];

  const profileQuery = new URLSearchParams({
    select: "id,issuer_rut,legal_name,sii_environment",
    id: `in.(${ids.join(",")})`,
    company_id: `eq.${identity.companyId}`,
  });

  const profiles = await supabaseRest<Array<{
    id: string;
    issuer_rut: string;
    legal_name: string;
    sii_environment: string;
  }>>(
    baseUrl,
    serviceKey,
    `company_tax_profiles?${profileQuery.toString()}`,
  );

  return profiles.map((profile) => ({
    id: profile.id,
    issuerRut: profile.issuer_rut,
    legalName: profile.legal_name,
    siiEnvironment: profile.sii_environment,
  }));
}
