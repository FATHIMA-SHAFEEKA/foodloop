
import { createServer } from "node:http";

import type { Server } from "node:http";
import type { Express } from "express";

export interface ServerLifecycleOptions {
  app: Express;
  host: string;
  port: number;
  shutdownTimeoutMs: number;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

export interface ServerLifecycle {
  server: Server;
  shutdown: (
    stopWorkers?: () => Promise<void>,
  ) => Promise<void>;
}

function listen(
  server: Server,
  host: string,
  port: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    function onError(error: Error): void {
      server.removeListener("listening", onListening);
      reject(error);
    }

    function onListening(): void {
      server.removeListener("error", onError);
      resolve();
    }

    server.once("error", onError);
    server.once("listening", onListening);

    server.listen(port, host);
  });
}

function closeServer(
  server: Server,
): Promise<void> {
  if (!server.listening) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });

    server.closeIdleConnections();
  });
}

export async function startServer(
  options: ServerLifecycleOptions,
): Promise<ServerLifecycle> {
  const server = createServer(options.app);

  try {
    await options.connect();

    await listen(
      server,
      options.host,
      options.port,
    );
  } catch (error) {
    try {
      await options.disconnect();
    } catch {
      // Preserve the original startup failure.
    }

    throw error;
  }

  let shutdownPromise: Promise<void> | undefined;

  function shutdown(
    stopWorkers?: () => Promise<void>,
  ): Promise<void> {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = performShutdown(stopWorkers);

    return shutdownPromise;
  }

  async function performShutdown(
    stopWorkers?: () => Promise<void>,
  ): Promise<void> {
    let timeout: ReturnType<typeof setTimeout>
      | undefined;

    const cleanup = async (): Promise<void> => {
      const results = await Promise.allSettled([
        closeServer(server),

        Promise.resolve().then(
          () => stopWorkers?.(),
        ),
      ]);

      try {
        const failure = results.find(
          (result) => result.status === "rejected",
        );

        if (failure?.status === "rejected") {
          throw failure.reason;
        }
      } finally {
        await options.disconnect();
      }
    };

    try {
      await Promise.race([
        cleanup(),

        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => {
            server.closeAllConnections();

            reject(
              new Error("Server shutdown timed out."),
            );
          }, options.shutdownTimeoutMs);
        }),
      ]);
    } finally {
      if (timeout) {
        clearTimeout(timeout);
      }
    }
  }

  return {
    server,
    shutdown,
  };
}
