import type { RequestHandler } from "express";

import { sendSuccess } from "../../utils/api-response.js";

import { getActiveCategories } from "./category.service.js";

export const getCategoriesController: RequestHandler =
  async (_req, res) => {
    const categories = await getActiveCategories();

    sendSuccess(res, categories);
  };
