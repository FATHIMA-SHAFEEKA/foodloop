


import type { RequestHandler } from "express";

import { sendSuccess } from
  "../../utils/api-response.js";

import { getValidatedData } from
  "../../utils/validated-data.js";

import type {
  RegisterInput,
  LoginInput,
} from "./auth.schemas.js";

import {
  registerAccount,
  authenticateAndCreateSession,
} from "./auth.service.js";



import { setSessionCookie } from
  "./session-cookie.js";

export const registerController: RequestHandler =
  async (_req, res): Promise<void> => {
    const input =
      getValidatedData<RegisterInput>(res);

    const account = await registerAccount(input);



    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, account, 201);
  };

export const loginController: RequestHandler =
  async (_req, res): Promise<void> => {
    const input =
      getValidatedData<LoginInput>(res);

    const { user, session } =
      await authenticateAndCreateSession(input);

    setSessionCookie(
      res,
      session.token,
      session.expiresAt,
    );

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, user, 200);
  };
