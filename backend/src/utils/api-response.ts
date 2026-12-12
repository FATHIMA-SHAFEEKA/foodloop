
import type { Response } from "express";

import type {
  ApiSuccessResponse,
  ApiPaginatedResponse,
  ApiErrorResponse,
  PaginationMeta,
  ValidationErrorDetail,
} from "../types/api.types.js";

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode: 200 | 201 = 200,
): void {
  const response: ApiSuccessResponse<T> = {
    success: true,
    data,
  };

  res.status(statusCode).json(response);
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  meta: PaginationMeta,
): void {
  const response: ApiPaginatedResponse<T> = {
    success: true,
    data,
    meta,
  };

  res.status(200).json(response);
}

export function sendNoContent(
  res: Response,
): void {
  res.status(204).end();
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: ValidationErrorDetail[],
): void {
  const response: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (details && details.length > 0) {
    response.error.details = details;
  }

  res.status(statusCode).json(response);
}
