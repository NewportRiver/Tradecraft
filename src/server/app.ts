// M1.1 Authoritative Express + Socket.io Server Factory
// Reusable by both production/dev CLI entry (server.ts -> dist/server.cjs)
// and in-process E2E security integration tests (tests/e2e-auth-socket.test.ts).
import express from "express";
import { createServer, Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server as SocketIOServer, Socket } from "socket.io";
import path from "node:path";
import fs from "node:fs";
import {
  GENESIS_MICRO_DIM,
  GENESIS_REFERENCE_USD,
  MICRO_DIM_PER_DIM,
} from "../../packages/simulation-core/src/index";
import {
  SessionSecurityGuard,
  TestAuthConfig,
  VerifiedAuthIdentity,
  buildAllowedOrigins,
  isAllowedOrigin,
  parseServerPort,
  validateTestAuthConfig,
  verifyFirebaseIdToken,
} from "./security";

interface AuthedSocket extends Socket {
  data: {
    identity?: VerifiedAuthIdentity;
    sessionId?: string;
    sessionGeneration?: number;
    evicted?: boolean;
  };
}

export interface TerraTradeServerOptions {
  port?: number | string;
  allowEphemeralPort?: boolean;
  host?: string;
  projectId?: string;
  allowedOrigins?: Set<string>;
  enableViteDevMiddleware?: boolean;
  serveStaticDist?: boolean;
  maxEventsPerSecond?: number;
  nowMsProvider?: () => number;
  /**
   * Test-only RS256 public key resolver & clock override.
   * Strictly rejected if NODE_ENV === "production".
   */
  testAuth?: TestAuthConfig;
  nodeEnv?: string;
}

export interface TerraTradeServerInstance {
  app: express.Express;
  httpServer: HttpServer;
  io: SocketIOServer;
  guard: SessionSecurityGuard;
  configuredPort: number;
  start: () => Promise<{ port: number; host: string }>;
  close: () => Promise<void>;
}

export function loadFirebaseProjectId(): string {
  const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
  const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as { projectId?: string };
  if (!raw.projectId) {
    throw new Error("Missing projectId in firebase-applet-config.json");
  }
  return raw.projectId;
}

export async function createTerraTradeServer(
  options: TerraTradeServerOptions = {}
): Promise<TerraTradeServerInstance> {
  const effectiveNodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  // Security invariant: test-only auth overrides are hard-blocked in production.
  validateTestAuthConfig(options.testAuth, effectiveNodeEnv);

  const configuredPort = parseServerPort(options.port, {
    defaultPort: 3000,
    allowEphemeral: options.allowEphemeralPort ?? false,
  });
  const host = options.host ?? "0.0.0.0";
  const projectId = options.testAuth?.projectId ?? options.projectId ?? loadFirebaseProjectId();
  const allowedOrigins =
    options.allowedOrigins ?? buildAllowedOrigins(process.env, configuredPort);
  const nowMsProvider = options.nowMsProvider ?? (() => Date.now());
  const nowSecProvider =
    options.testAuth?.nowSecProvider ?? (() => Math.floor(nowMsProvider() / 1000));

  const app = express();
  app.disable("x-powered-by");

  const httpServer = createServer(app);
  const guard = new SessionSecurityGuard({
    maxEventsPerSecond: options.maxEventsPerSecond ?? 25,
  });
  const activeSockets = new Map<string, AuthedSocket>();

  // Minimal zero-leak health endpoint (no secrets, env vars, versions, or stack traces)
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ ok: true, status: "healthy" });
  });

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin, allowedOrigins)) {
          callback(null, true);
        } else {
          callback(new Error("Origin not allowed by CORS policy"));
        }
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  const verifyToken = (token: unknown) =>
    verifyFirebaseIdToken(token, {
      projectId,
      nowSec: nowSecProvider(),
      publicKeyResolver: options.testAuth?.publicKeyResolver,
    });

  // Enforce cryptographic RS256 Firebase ID token verification before Socket.io connection.
  io.use(async (socket: AuthedSocket, next) => {
    const token = socket.handshake.auth?.token;
    const verification = await verifyToken(token);
    if (!verification.ok) {
      return next(new Error(`unauthorized:${verification.code}`));
    }
    socket.data.identity = verification.identity;
    next();
  });

  io.on("connection", (socket: AuthedSocket) => {
    const identity = socket.data.identity;
    if (!identity) {
      socket.disconnect(true);
      return;
    }

    const nowMs = nowMsProvider();
    // Enforce strict single-active-session semantics immediately upon authenticated connection.
    const { record, evicted } = guard.registerSessionWithEviction(
      identity,
      socket.id,
      undefined,
      nowMs
    );
    socket.data.sessionId = record.sessionId;
    socket.data.sessionGeneration = record.sessionGeneration;
    socket.data.evicted = false;
    activeSockets.set(socket.id, socket);

    // Notify and disconnect any superseded session after new session is atomically active.
    if (evicted) {
      const oldSocket = activeSockets.get(evicted.socketId);
      if (oldSocket) {
        oldSocket.data.evicted = true;
        oldSocket.emit("sessionEvicted", {
          ok: false,
          code: "session_evicted",
          reason: "Your account connected from a newer authorized session.",
          sessionId: evicted.sessionId,
        });
        // Delay raw disconnect slightly only so the eviction notification frame flushes;
        // guard.assertActiveSession already rejects any frames from oldSocket immediately.
        setTimeout(() => {
          if (oldSocket.connected) {
            oldSocket.disconnect(true);
          }
        }, 25);
      }
    }

    const sessionCtx = () => ({
      socketId: socket.id,
      sessionId: socket.data.sessionId ?? "",
    });

    const enforceRateAndSession = (eventName: string): { ok: true } | { ok: false; code: string; reason: string } => {
      const check = guard.checkEventRateLimit(
        identity.uid,
        socket.id,
        socket.data.sessionId ?? "",
        nowMsProvider()
      );
      if (!check.ok) {
        if (check.code === "token_expired") {
          socket.emit("authExpired", {
            ok: false,
            code: check.code,
            reason: check.reason,
            event: eventName,
          });
        } else if (check.code === "rate_limited") {
          socket.emit("rateLimited", {
            ok: false,
            code: check.code,
            reason: check.reason,
            event: eventName,
          });
        }
        return { ok: false, code: check.code, reason: check.reason };
      }
      return { ok: true };
    };

    socket.on("join", (playerData: unknown) => {
      const gate = enforceRateAndSession("join");
      if (!gate.ok) {
        socket.emit("sessionRejected", { ok: false, code: gate.code, reason: gate.reason });
        return;
      }

      const requestedName =
        playerData && typeof playerData === "object"
          ? (playerData as Record<string, unknown>).name
          : undefined;
      const updated = guard.updateDisplayName(
        identity.uid,
        socket.id,
        socket.data.sessionId ?? "",
        requestedName,
        nowMsProvider()
      );
      if (!updated.ok) {
        socket.emit("sessionRejected", updated);
        return;
      }

      const player = updated.record;
      const publicPlayer = {
        id: player.charId,
        charId: player.charId,
        name: player.name,
        position: player.position,
        rotation: player.rotation,
      };
      socket.broadcast.emit("playerJoined", publicPlayer);
      socket.emit("init", {
        self: publicPlayer,
        session: {
          sessionId: player.sessionId,
          generation: player.sessionGeneration,
          tokenExpSec: player.tokenExpSec,
        },
        players: guard.publicSnapshot(),
        worldObjects: [],
        persistenceMode: "session_ephemeral_m1_1",
        economyReference: {
          referenceOnly: true,
          authoritativePersistence: false,
          unit: "uDIM",
          microDimPerDim: MICRO_DIM_PER_DIM,
          genesisMicroDim: GENESIS_MICRO_DIM,
          genesisReferenceUsd: GENESIS_REFERENCE_USD,
        },
      });
    });

    socket.on("reauthenticate", async (payload: unknown) => {
      const token =
        payload && typeof payload === "object"
          ? (payload as Record<string, unknown>).token
          : undefined;
      const verification = await verifyToken(token);
      if (!verification.ok) {
        socket.emit("reauthenticateResult", verification);
        return;
      }
      const res = guard.reauthenticateSession(
        identity.uid,
        socket.id,
        socket.data.sessionId ?? "",
        verification.identity,
        nowMsProvider()
      );
      if (!res.ok) {
        socket.emit("reauthenticateResult", res);
        return;
      }
      socket.data.identity = verification.identity;
      socket.emit("reauthenticateResult", {
        ok: true,
        sessionId: res.record.sessionId,
        tokenExpSec: res.record.tokenExpSec,
      });
    });

    socket.on("move", (moveData: unknown) => {
      const gate = enforceRateAndSession("move");
      if (!gate.ok) {
        socket.emit("moveRejected", { ok: false, code: gate.code, reason: gate.reason });
        return;
      }
      const res = guard.validateAndApplyMove(
        identity.uid,
        moveData,
        nowMsProvider(),
        sessionCtx()
      );
      if (!res.ok) {
        if (res.code !== "rate_limited") {
          socket.emit("moveRejected", {
            ok: false,
            code: res.code,
            reason: res.reason,
            position: res.authoritativePosition,
          });
        }
        return;
      }
      socket.broadcast.emit("playerMoved", {
        id: identity.charId,
        position: res.position,
        rotation: res.rotation,
      });
    });

    // Reject unvalidated/prototype trades cleanly; never emit false 'tradeExecuted'.
    socket.on("trade", (tradeData: unknown) => {
      const gate = enforceRateAndSession("trade");
      if (!gate.ok) {
        socket.emit("tradeRejected", {
          ok: false,
          settled: false,
          code: gate.code,
          reason: gate.reason,
        });
        return;
      }
      const result = guard.validateTradeRequest(
        identity.uid,
        tradeData,
        nowMsProvider(),
        sessionCtx()
      );
      socket.emit("tradeRejected", result);
    });

    // Reject unauthorized direct client world mutations.
    socket.on("worldModify", () => {
      const gate = enforceRateAndSession("worldModify");
      if (!gate.ok) {
        socket.emit("worldModifyRejected", { ok: false, code: gate.code, reason: gate.reason });
        return;
      }
      socket.emit(
        "worldModifyRejected",
        guard.rejectUnauthorizedMutation(identity.uid, "world_modify", nowMsProvider(), sessionCtx())
      );
    });

    // Reject unauthorized direct client inventory mutations.
    socket.on("inventoryModify", () => {
      const gate = enforceRateAndSession("inventoryModify");
      if (!gate.ok) {
        socket.emit("inventoryModifyRejected", { ok: false, code: gate.code, reason: gate.reason });
        return;
      }
      socket.emit(
        "inventoryModifyRejected",
        guard.rejectUnauthorizedMutation(
          identity.uid,
          "inventory_modify",
          nowMsProvider(),
          sessionCtx()
        )
      );
    });

    // Reject unauthorized direct client balance / currency mutations.
    socket.on("balanceModify", () => {
      const gate = enforceRateAndSession("balanceModify");
      if (!gate.ok) {
        socket.emit("balanceModifyRejected", { ok: false, code: gate.code, reason: gate.reason });
        return;
      }
      socket.emit(
        "balanceModifyRejected",
        guard.rejectUnauthorizedMutation(
          identity.uid,
          "balance_modify",
          nowMsProvider(),
          sessionCtx()
        )
      );
    });

    socket.on("disconnect", () => {
      activeSockets.delete(socket.id);
      if (guard.disconnectSocket(identity.uid, socket.id, socket.data.sessionId)) {
        io.emit("playerLeft", identity.charId);
      }
    });
  });

  let viteServer: { close: () => Promise<void> } | null = null;
  if (options.enableViteDevMiddleware) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else if (options.serveStaticDist) {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  let closed = false;

  const start = (): Promise<{ port: number; host: string }> =>
    new Promise((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        httpServer.off("listening", onListening);
        reject(err);
      };
      const onListening = () => {
        httpServer.off("error", onError);
        const addr = httpServer.address() as AddressInfo | null;
        const boundPort = addr?.port ?? configuredPort;
        if (boundPort > 0) {
          allowedOrigins.add(`http://localhost:${boundPort}`);
          allowedOrigins.add(`http://127.0.0.1:${boundPort}`);
        }
        resolve({ port: boundPort, host });
      };
      httpServer.once("error", onError);
      httpServer.once("listening", onListening);
      httpServer.listen(configuredPort, host);
    });

  const close = async (): Promise<void> => {
    if (closed) return;
    closed = true;

    for (const sock of activeSockets.values()) {
      try {
        sock.disconnect(true);
      } catch {
        /* ignore disconnect error during shutdown */
      }
    }
    activeSockets.clear();

    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });

    if (viteServer) {
      await viteServer.close();
      viteServer = null;
    }

    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
  };

  return {
    app,
    httpServer,
    io,
    guard,
    configuredPort,
    start,
    close,
  };
}
