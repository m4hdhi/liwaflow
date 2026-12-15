import type { z } from "zod";

export class ApiError extends Error {
  constructor(public status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 500 | 502 | 503, public code: string, message: string) {
    super(message);
  }
}

export const badRequest = (message: string, code = "bad_request") => new ApiError(400, code, message);
export const notFound = (what = "Resource") => new ApiError(404, "not_found", `${what} not found.`);
export const conflict = (message: string, code = "conflict") => new ApiError(409, code, message);
export const forbidden = (message = "You do not have permission to do this.") => new ApiError(403, "forbidden", message);
export const unauthorized = (message = "Sign in to continue.") => new ApiError(401, "unauthorized", message);

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    throw new ApiError(422, "validation_failed", `${where}${issue?.message ?? "Invalid input."}`);
  }
  return result.data;
}
