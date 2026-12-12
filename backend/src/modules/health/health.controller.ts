
import type { RequestHandler } from "express";

import {
  sendSuccess,
} from "../../utils/api-response.js";

export const getHealth: RequestHandler = (
  _req,
  res,
): void => {
  res.setHeader("Cache-Control", "no-store");

  sendSuccess(res, {
    status: "ok",
  });
};
