export interface ApiErrorItem {
  field?: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: ApiErrorItem[];
}

export interface Operator {
  id: string;
  name: string;
  email: string;
}

export interface HealthData {
  status: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    status: string;
  };
}

export class ApiError extends Error {
  status: number;
  errors: ApiErrorItem[];

  constructor(message: string, status: number, errors: ApiErrorItem[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      payload?.message || `Request failed with ${response.status}`,
      response.status,
      payload?.errors ?? []
    );
  }

  return payload;
}

export async function fetchHealth(): Promise<ApiResponse<HealthData>> {
  return apiFetch<HealthData>("/api/v1/health", { cache: "no-store" });
}

export async function fetchCurrentOperator(): Promise<Operator> {
  const response = await apiFetch<{ operator: Operator }>("/api/v1/auth/me", {
    cache: "no-store",
  });
  if (!response.data?.operator) {
    throw new ApiError("Invalid session response", 500);
  }
  return response.data.operator;
}

export async function loginOperator(
  email: string,
  password: string
): Promise<Operator> {
  const response = await apiFetch<{ operator: Operator }>(
    "/api/v1/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }
  );
  if (!response.data?.operator) {
    throw new ApiError("Invalid login response", 500);
  }
  return response.data.operator;
}

export async function logoutOperator(): Promise<void> {
  await apiFetch<null>("/api/v1/auth/logout", {
    method: "POST",
  });
}

export async function fetchDemoStatus(): Promise<boolean> {
  try {
    const response = await apiFetch<{ demoMode: boolean }>(
      "/api/v1/auth/demo-status",
      { cache: "no-store" }
    );
    return Boolean(response.data?.demoMode);
  } catch {
    return false;
  }
}

export async function loginDemoOperator(): Promise<Operator> {
  const response = await apiFetch<{ operator: Operator }>(
    "/api/v1/auth/demo",
    {
      method: "POST",
    }
  );
  if (!response.data?.operator) {
    throw new ApiError("Invalid demo session response", 500);
  }
  return response.data.operator;
}
