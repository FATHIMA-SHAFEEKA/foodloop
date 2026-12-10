import app from "./app.js";
import { env } from "./config/env.js";

const server = app.listen(env.port, env.host, () => {
  console.log("FoodLoop API started successfully.");
  console.log(`Environment: ${env.nodeEnv}`);
  console.log(`Server: http://${env.host}:${env.port}`);
  console.log(
    `Health: http://${env.host}:${env.port}/api/v1/health`
  );
});

server.on("error", (error: Error) => {
  console.error("Failed to start FoodLoop API:", error.message);
  process.exitCode = 1;
});

function shutdown(): void {
  console.log("Shutting down FoodLoop API...");

  server.close((error) => {
    if (error) {
      console.error("Shutdown failed:", error.message);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
