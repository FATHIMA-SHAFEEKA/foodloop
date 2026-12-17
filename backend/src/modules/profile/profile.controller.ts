import type {
  RequestHandler,
} from "express";

import {
  getAuthenticatedUser,
} from "../../utils/authenticated-user.js";

import {
  getValidatedData,
} from "../../utils/validated-data.js";

import {
  sendSuccess,
} from "../../utils/api-response.js";

import type {
  UpdateProfileInput,
} from "./profile.schemas.js";

import {
  getOwnProfile,
  updateOwnProfile,
} from "./profile.service.js";

export const getProfileController: RequestHandler =
  async (_req, res) => {
    const identity =
      getAuthenticatedUser(res);

    const profile =
      await getOwnProfile(identity.userId);

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, profile);
  };

export const updateProfileController: RequestHandler =
  async (_req, res) => {
    const identity =
      getAuthenticatedUser(res);

    const input =
      getValidatedData<UpdateProfileInput>(res);

    const profile =
      await updateOwnProfile(
        identity.userId,
        input,
      );

    res.setHeader(
      "Cache-Control",
      "no-store",
    );

    sendSuccess(res, profile);
  };