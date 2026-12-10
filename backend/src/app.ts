import express from "express";
import apiRouter from "./routes/index.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();

app.disable("x-powered-by");

app.use(express.json({ limit: "1mb" }));

app.use("/api/v1", apiRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "The requested resource was not found.",
    },
  });
});

app.use(errorHandler);

export default app;
