
import type {
  ValidationErrorDetail,
} from "../types/api.types.js";

export type AppErrorStatus =
  | 400
  | 401
  | 403
  | 404
  | 409
  | 413
  | 415
  | 429
  | 500
  | 503;

export interface AppErrorOptions {
  statusCode: AppErrorStatus;
  code: string;
  message: string;
  details?: ValidationErrorDetail[];
}

export class AppError extends Error {
  public readonly statusCode: AppErrorStatus;
  public readonly code: string;
  public readonly details?: ValidationErrorDetail[];

  constructor(options: AppErrorOptions) {
    super(options.message);

    this.name = "AppError";
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
  }
}
