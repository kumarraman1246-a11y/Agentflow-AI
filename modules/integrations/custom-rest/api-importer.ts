import type {
  CustomRestAuthType,
  CustomRestEndpointPreset,
} from "../core/integration.types";

export interface ImportedApiResult {
  name?: string;
  baseUrl: string;
  authType: CustomRestAuthType;
  apiKeyHeader?: string;
  secretValue?: string;
  endpoints: CustomRestEndpointPreset[];
}

type HttpMethod = CustomRestEndpointPreset["method"];

const SUPPORTED_METHODS = new Set<HttpMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

function normalizeMethod(raw?: string, hasBody = false): HttpMethod {
  const upper = raw?.trim().toUpperCase();
  if (upper && SUPPORTED_METHODS.has(upper as HttpMethod)) {
    return upper as HttpMethod;
  }
  return hasBody ? "POST" : "GET";
}

function makeEndpointId(method: string, path: string): string {
  return `${method.toLowerCase()}:${path.replace(/[^a-zA-Z0-9/_-]/g, "_")}`;
}

function buildEndpointName(method: HttpMethod, path: string): string {
  const clean = path.split("?")[0] || "/";
  return `${method} ${clean}`;
}

function tryParseJsonObject(raw?: string): Record<string, unknown> | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) return undefined;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Ignore non-JSON bodies
  }
  return undefined;
}

function extractAuthFromHeaders(headers: Record<string, string>): {
  authType: CustomRestAuthType;
  apiKeyHeader?: string;
  secretValue?: string;
} {
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower === "authorization") {
      if (value.toLowerCase().startsWith("bearer ")) {
        return {
          authType: "bearer",
          secretValue: value.slice(7).trim(),
        };
      }
      return {
        authType: "api_key",
        apiKeyHeader: key,
        secretValue: value.trim(),
      };
    }
    if (lower === "cookie") {
      return {
        authType: "api_key",
        apiKeyHeader: "Cookie",
        secretValue: value.trim(),
      };
    }
    if (
      lower === "x-api-key" ||
      lower === "api-key" ||
      lower.endsWith("-api-key") ||
      lower.endsWith("-token")
    ) {
      return {
        authType: "api_key",
        apiKeyHeader: key,
        secretValue: value.trim(),
      };
    }
  }

  return { authType: "none" };
}

/**
 * Tokenizes a shell command supporting single quotes, double quotes, ANSI-C $'...' strings,
 * and escaped characters.
 */
function tokenizeShellCommand(input: string): string[] {
  let normalized = input
    .replace(/\\\r?\n/g, " ")
    .replace(/\^\r?\n/g, " ")
    .trim();

  // Support Windows Chrome DevTools "Copy as cURL (cmd)" escaping (^", ^\, ^(, ^))
  if (normalized.includes('^"')) {
    normalized = normalized
      .replace(/\^\\\^"/g, '\\"')
      .replace(/\^"/g, '"')
      .replace(/\^([()&|<>^])/g, "$1");
  }

  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i]!;
    const next = normalized[i + 1];

    if (!quote && ch === "$" && next === "'") {
      quote = "'";
      i += 1;
      continue;
    }

    if (quote) {
      if (ch === "\\" && quote === '"' && next !== undefined) {
        current += next;
        i += 1;
        continue;
      }
      if (ch === "\\" && quote === "'" && next === "'") {
        current += "'";
        i += 1;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      current += ch;
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }

    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
      continue;
    }

    current += ch;
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

/**
 * Parses a Chrome DevTools "Copy as cURL" snippet into a Custom REST integration config
 * and endpoint preset.
 */
export function parseCurlCommand(raw: string): ImportedApiResult {
  const tokens = tokenizeShellCommand(raw);
  if (tokens.length === 0 || tokens[0]?.toLowerCase() !== "curl") {
    throw new Error("Input does not look like a cURL command.");
  }

  let urlStr: string | undefined;
  let methodStr: string | undefined;
  let bodyStr: string | undefined;
  const headers: Record<string, string> = {};

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i]!;
    const next = tokens[i + 1];

    if ((token === "-X" || token === "--request") && next) {
      methodStr = next;
      i += 1;
    } else if ((token === "-H" || token === "--header") && next) {
      const colonIdx = next.indexOf(":");
      if (colonIdx > 0) {
        const headerName = next.slice(0, colonIdx).trim();
        const headerValue = next.slice(colonIdx + 1).trim();
        headers[headerName] = headerValue;
      }
      i += 1;
    } else if ((token === "-b" || token === "--cookie") && next) {
      headers.Cookie = next;
      i += 1;
    } else if (
      (token === "-d" ||
        token === "--data" ||
        token === "--data-raw" ||
        token === "--data-binary" ||
        token === "--data-urlencode") &&
      next
    ) {
      bodyStr = next;
      i += 1;
    } else if (!token.startsWith("-") && /^https?:\/\//i.test(token)) {
      urlStr = token;
    } else if (token === "--url" && next) {
      urlStr = next;
      i += 1;
    }
  }

  if (!urlStr) {
    throw new Error("Could not find an HTTP/HTTPS URL in the cURL command.");
  }

  const parsedUrl = new URL(urlStr);
  const sampleBody = tryParseJsonObject(bodyStr);
  const method = normalizeMethod(methodStr, Boolean(bodyStr));
  const path = `${parsedUrl.pathname}${parsedUrl.search}` || "/";
  const auth = extractAuthFromHeaders(headers);

  return {
    name: parsedUrl.hostname,
    baseUrl: parsedUrl.origin,
    ...auth,
    endpoints: [
      {
        id: makeEndpointId(method, path),
        name: buildEndpointName(method, path),
        method,
        path,
        requiredFields: sampleBody ? Object.keys(sampleBody) : undefined,
        sampleBody,
      },
    ],
  };
}

/**
 * Parses a Chrome DevTools "Copy as fetch" snippet.
 */
export function parseFetchSnippet(raw: string): ImportedApiResult {
  const match = raw.match(
    /fetch\(\s*["'`](https?:\/\/[^"'`]+)["'`]\s*(?:,\s*(\{[\s\S]*\}))?\s*\)/,
  );
  if (!match) {
    throw new Error("Could not parse fetch(...) snippet.");
  }

  const parsedUrl = new URL(match[1]!);
  let options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  } = {};

  if (match[2]) {
    try {
      options = JSON.parse(match[2]) as typeof options;
    } catch {
      // Fallback: extract method/headers/body via simple regexes if JS keys aren't quoted
      const methodMatch = match[2].match(/method\s*:\s*["']([A-Za-z]+)["']/i);
      if (methodMatch) options.method = methodMatch[1];
    }
  }

  const sampleBody =
    typeof options.body === "string"
      ? tryParseJsonObject(options.body)
      : undefined;
  const method = normalizeMethod(options.method, Boolean(options.body));
  const path = `${parsedUrl.pathname}${parsedUrl.search}` || "/";
  const auth = extractAuthFromHeaders(options.headers ?? {});

  return {
    name: parsedUrl.hostname,
    baseUrl: parsedUrl.origin,
    ...auth,
    endpoints: [
      {
        id: makeEndpointId(method, path),
        name: buildEndpointName(method, path),
        method,
        path,
        requiredFields: sampleBody ? Object.keys(sampleBody) : undefined,
        sampleBody,
      },
    ],
  };
}

function buildSampleFromSchema(
  schema: Record<string, unknown> | undefined,
  rootSpec: Record<string, unknown>,
  depth = 0,
): { sample?: Record<string, unknown>; requiredFields?: string[] } {
  if (!schema || depth > 3) return {};

  let resolved = schema;
  if (typeof schema.$ref === "string" && schema.$ref.startsWith("#/")) {
    const parts = schema.$ref.slice(2).split("/");
    let cur: unknown = rootSpec;
    for (const part of parts) {
      if (typeof cur === "object" && cur !== null) {
        cur = (cur as Record<string, unknown>)[part];
      } else {
        cur = undefined;
        break;
      }
    }
    if (typeof cur === "object" && cur !== null) {
      resolved = cur as Record<string, unknown>;
    }
  }

  const properties = resolved.properties as
    | Record<string, Record<string, unknown>>
    | undefined;
  const required = Array.isArray(resolved.required)
    ? resolved.required.filter((item): item is string => typeof item === "string")
    : undefined;

  if (!properties || typeof properties !== "object") {
    return { requiredFields: required };
  }

  const sample: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(properties)) {
    if (prop.example !== undefined) {
      sample[key] = prop.example;
    } else if (prop.type === "number" || prop.type === "integer") {
      sample[key] = 0;
    } else if (prop.type === "boolean") {
      sample[key] = false;
    } else if (prop.type === "array") {
      sample[key] = [];
    } else if (prop.type === "object") {
      sample[key] = buildSampleFromSchema(prop, rootSpec, depth + 1).sample ?? {};
    } else {
      sample[key] = `<${key}>`;
    }
  }

  return {
    sample,
    requiredFields: required && required.length > 0 ? required : Object.keys(properties),
  };
}

/**
 * Parses an OpenAPI 3.x or Swagger 2.0 JSON specification into endpoint presets.
 */
export function parseOpenApiSpec(
  specInput: unknown,
  fallbackBaseUrl?: string,
): ImportedApiResult {
  const spec =
    typeof specInput === "string"
      ? (JSON.parse(specInput) as Record<string, unknown>)
      : (specInput as Record<string, unknown>);

  if (!spec || typeof spec !== "object" || !spec.paths || typeof spec.paths !== "object") {
    throw new Error("Invalid OpenAPI/Swagger specification: missing paths.");
  }

  const info = spec.info as { title?: string } | undefined;
  let baseUrl = fallbackBaseUrl?.trim() ?? "";

  const servers = spec.servers as Array<{ url?: string }> | undefined;
  if (!baseUrl && Array.isArray(servers) && servers[0]?.url) {
    baseUrl = servers[0].url;
  }
  if (!baseUrl && typeof spec.host === "string") {
    const schemes = Array.isArray(spec.schemes) ? spec.schemes : ["https"];
    const basePath = typeof spec.basePath === "string" ? spec.basePath : "";
    baseUrl = `${schemes[0] ?? "https"}://${spec.host}${basePath}`;
  }

  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    throw new Error(
      "OpenAPI spec does not include an absolute server URL. Please provide a Base URL.",
    );
  }

  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const endpoints: CustomRestEndpointPreset[] = [];

  for (const [path, pathItem] of Object.entries(
    spec.paths as Record<string, Record<string, unknown>>,
  )) {
    if (!pathItem || typeof pathItem !== "object") continue;

    for (const [methodKey, opValue] of Object.entries(pathItem)) {
      const upper = methodKey.toUpperCase();
      if (!SUPPORTED_METHODS.has(upper as HttpMethod)) continue;
      if (!opValue || typeof opValue !== "object") continue;

      const op = opValue as Record<string, unknown>;
      const method = upper as HttpMethod;
      const summary =
        typeof op.summary === "string"
          ? op.summary
          : typeof op.description === "string"
            ? op.description
            : undefined;

      let schema: Record<string, unknown> | undefined;
      const requestBody = op.requestBody as
        | { content?: Record<string, { schema?: Record<string, unknown> }> }
        | undefined;
      if (requestBody?.content?.["application/json"]?.schema) {
        schema = requestBody.content["application/json"].schema;
      } else if (Array.isArray(op.parameters)) {
        const bodyParam = op.parameters.find(
          (p): p is { in?: string; schema?: Record<string, unknown> } =>
            typeof p === "object" && p !== null && (p as { in?: string }).in === "body",
        );
        schema = bodyParam?.schema;
      }

      const { sample, requiredFields } = buildSampleFromSchema(schema, spec);

      endpoints.push({
        id: makeEndpointId(method, path),
        name: summary || buildEndpointName(method, path),
        method,
        path,
        description: summary,
        requiredFields,
        sampleBody: sample,
      });

      if (endpoints.length >= 40) break;
    }
    if (endpoints.length >= 40) break;
  }

  return {
    name: info?.title,
    baseUrl: normalizedBase,
    authType: "none",
    endpoints,
  };
}

/**
 * Auto-detects cURL, fetch, or OpenAPI JSON input and returns imported config + endpoints.
 */
export function importApiSnippet(
  rawInput: string,
  fallbackBaseUrl?: string,
): ImportedApiResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Paste a cURL command, fetch() snippet, or OpenAPI JSON.");
  }

  if (/^curl\b/i.test(trimmed)) {
    return parseCurlCommand(trimmed);
  }
  if (/^fetch\s*\(/i.test(trimmed)) {
    return parseFetchSnippet(trimmed);
  }
  if (trimmed.startsWith("{")) {
    return parseOpenApiSpec(trimmed, fallbackBaseUrl);
  }

  throw new Error(
    "Unrecognized format. Paste a cURL command, fetch(...) snippet, or OpenAPI JSON.",
  );
}
