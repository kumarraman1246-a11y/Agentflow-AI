import { ZodError } from "zod";

export type ErrorCategory =
  | "transient_network"
  | "rate_limit"
  | "timeout"
  | "auth_error"
  | "validation_error"
  | "integration_error"
  | "approval_rejected"
  | "cancelled"
  | "unknown";

export interface ClassifiedError {
  category: ErrorCategory;
  code: string;
  message: string;
  recoverable: boolean;
}

const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

const TIMEOUT_CODES = new Set([
  "ETIMEDOUT",
  "ESOCKETTIMEDOUT",
  "ABORT_ERR",
  "ERR_TIMEOUT",
]);

function extractStatusCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const record = error as Record<string, unknown>;
  const directStatus = record.status ?? record.statusCode;

  if (typeof directStatus === "number" && Number.isFinite(directStatus)) {
    return directStatus;
  }

  if (
    typeof record.response === "object" &&
    record.response !== null &&
    typeof (record.response as Record<string, unknown>).status === "number"
  ) {
    return (record.response as Record<string, unknown>).status as number;
  }

  return undefined;
}

function extractErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const record = error as Record<string, unknown>;

  if (typeof record.code === "string" && record.code.trim().length > 0) {
    return record.code.trim();
  }

  if (record.cause) {
    return extractErrorCode(record.cause);
  }

  return undefined;
}

/**
 * Classifies an arbitrary error or structured node error into a normalized
 * reliability category and determines whether it is recoverable via retry.
 */
export function classifyError(
  error: unknown,
  fallbackCode = "NODE_EXECUTION_ERROR",
): ClassifiedError {
  if (error instanceof ZodError) {
    return {
      category: "validation_error",
      code: "VALIDATION_ERROR",
      message: error.message,
      recoverable: false,
    };
  }

  // Handle already-structured error objects (e.g., NodeResult.error)
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "message" in error &&
    typeof (error as Record<string, unknown>).code === "string" &&
    typeof (error as Record<string, unknown>).message === "string" &&
    !(error instanceof Error)
  ) {
    const structured = error as {
      code: string;
      message: string;
      recoverable?: boolean;
      category?: ErrorCategory;
    };

    if (structured.category) {
      return {
        category: structured.category,
        code: structured.code,
        message: structured.message,
        recoverable: structured.recoverable ?? false,
      };
    }

    const inferred = classifyByMessageAndCode(
      structured.code,
      structured.message,
      undefined,
      structured.recoverable,
    );

    return {
      ...inferred,
      code: structured.code,
      message: structured.message,
    };
  }

  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "An unexpected error occurred.";

  const rawCode = extractErrorCode(error);
  const statusCode = extractStatusCode(error);

  return classifyByMessageAndCode(
    rawCode ?? fallbackCode,
    message,
    statusCode,
  );
}

function classifyByMessageAndCode(
  code: string,
  message: string,
  statusCode?: number,
  explicitRecoverable?: boolean,
): ClassifiedError {
  const upperCode = code.toUpperCase();
  const lowerMessage = message.toLowerCase();

  if (
    upperCode.includes("CANCEL") ||
    lowerMessage.includes("was cancelled") ||
    lowerMessage.includes("execution cancelled")
  ) {
    return {
      category: "cancelled",
      code,
      message,
      recoverable: false,
    };
  }

  if (
    upperCode.includes("APPROVAL_REJECTED") ||
    lowerMessage.includes("approval rejected") ||
    lowerMessage.includes("rejected by user")
  ) {
    return {
      category: "approval_rejected",
      code,
      message,
      recoverable: false,
    };
  }

  if (
    statusCode === 429 ||
    upperCode.includes("RATE_LIMIT") ||
    upperCode === "RESOURCE_EXHAUSTED" ||
    lowerMessage.includes("rate limit") ||
    lowerMessage.includes("too many requests") ||
    lowerMessage.includes("quota exceeded") ||
    lowerMessage.includes("429")
  ) {
    return {
      category: "rate_limit",
      code: upperCode === "NODE_EXECUTION_ERROR" ? "RATE_LIMIT_EXCEEDED" : code,
      message,
      recoverable: explicitRecoverable ?? true,
    };
  }

  if (
    TIMEOUT_CODES.has(upperCode) ||
    statusCode === 408 ||
    statusCode === 504 ||
    upperCode.includes("TIMEOUT") ||
    lowerMessage.includes("timed out") ||
    lowerMessage.includes("timeout")
  ) {
    return {
      category: "timeout",
      code: upperCode === "NODE_EXECUTION_ERROR" ? "EXECUTION_TIMEOUT" : code,
      message,
      recoverable: explicitRecoverable ?? true,
    };
  }

  if (
    TRANSIENT_NETWORK_CODES.has(upperCode) ||
    statusCode === 502 ||
    statusCode === 503 ||
    lowerMessage.includes("econnreset") ||
    lowerMessage.includes("econnrefused") ||
    lowerMessage.includes("socket hang up") ||
    lowerMessage.includes("network error") ||
    lowerMessage.includes("service unavailable") ||
    lowerMessage.includes("temporarily unavailable")
  ) {
    return {
      category: "transient_network",
      code: upperCode === "NODE_EXECUTION_ERROR" ? "TRANSIENT_NETWORK_ERROR" : code,
      message,
      recoverable: explicitRecoverable ?? true,
    };
  }

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    upperCode.includes("AUTH") ||
    upperCode.includes("UNAUTHORIZED") ||
    upperCode.includes("FORBIDDEN") ||
    lowerMessage.includes("unauthorized") ||
    lowerMessage.includes("forbidden") ||
    lowerMessage.includes("invalid api key") ||
    lowerMessage.includes("authentication failed")
  ) {
    return {
      category: "auth_error",
      code: upperCode === "NODE_EXECUTION_ERROR" ? "AUTH_ERROR" : code,
      message,
      recoverable: false,
    };
  }

  if (
    statusCode === 400 ||
    statusCode === 422 ||
    upperCode.startsWith("INVALID_") ||
    upperCode.includes("VALIDATION") ||
    lowerMessage.includes("validation failed") ||
    lowerMessage.includes("invalid input")
  ) {
    return {
      category: "validation_error",
      code,
      message,
      recoverable: false,
    };
  }

  if (
    upperCode.includes("INTEGRATION") ||
    lowerMessage.includes("integration")
  ) {
    return {
      category: "integration_error",
      code,
      message,
      recoverable: explicitRecoverable ?? false,
    };
  }

  return {
    category: "unknown",
    code,
    message,
    recoverable: explicitRecoverable ?? false,
  };
}
