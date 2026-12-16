import { createTerraTradeServer } from "./src/server/app";
import { InvalidPortError, parseServerPort } from "./src/server/security";

async function main() {
  let port: number;
  try {
    port = parseServerPort(process.env.PORT, { defaultPort: 3000, allowEphemeral: false });
  } catch (err) {
    const message = err instanceof InvalidPortError ? err.message : "Invalid PORT configuration.";
    console.error(`[TerraTrade] Startup aborted: ${message}`);
    process.exit(1);
  }

  const isProd = process.env.NODE_ENV === "production";
  const server = await createTerraTradeServer({
    port,
    host: "0.0.0.0",
    enableViteDevMiddleware: !isProd,
    serveStaticDist: isProd,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[TerraTrade] Received ${signal}; shutting down cleanly...`);
    try {
      await server.close();
      process.exit(0);
    } catch {
      process.exit(1);
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    const bound = await server.start();
    console.log(
      `Server running on http://localhost:${bound.port} (M1.1 auth-hardened, validated PORT, ephemeral session map)`
    );
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "EADDRINUSE") {
      console.error(
        `[TerraTrade] Startup aborted: port ${port} is already in use (EADDRINUSE). Set PORT to an available port.`
      );
    } else {
      console.error(`[TerraTrade] Startup aborted: ${(err as Error)?.message ?? "listen failed"}`);
    }
    await server.close().catch(() => undefined);
    process.exit(1);
  }
}

void main();
