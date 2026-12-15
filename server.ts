import express from "express";
import { createServer } from "http";
import { Server, Socket } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import {
  SessionSecurityGuard,
  VerifiedAuthIdentity,
  buildAllowedOrigins,
  isAllowedOrigin,
  verifyFirebaseIdToken,
} from "./src/server/security";

interface AuthedSocket extends Socket {
  data: {
    identity?: VerifiedAuthIdentity;
  };
}

function loadFirebaseProjectId(): string {
  const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
  const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8")) as { projectId?: string };
  if (!raw.projectId) {
    throw new Error("Missing projectId in firebase-applet-config.json");
  }
  return raw.projectId;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const allowedOrigins = buildAllowedOrigins(process.env);
  const projectId = loadFirebaseProjectId();
  const guard = new SessionSecurityGuard();

  const io = new Server(httpServer, {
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

  const PORT = 3000;

  // M1-C: Enforce cryptographic Firebase ID token verification before Socket.io connection.
  io.use(async (socket: AuthedSocket, next) => {
    const token = socket.handshake.auth?.token;
    const verification = await verifyFirebaseIdToken(token, { projectId });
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

    socket.on("join", (playerData: unknown) => {
      const requestedName =
        playerData && typeof playerData === "object"
          ? (playerData as Record<string, unknown>).name
          : undefined;
      // Permanent identity bound to verified Firebase UID; never mints currency on join.
      const player = guard.registerSession(identity, socket.id, requestedName);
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
        players: guard.publicSnapshot(),
        worldObjects: [],
        persistenceMode: "session_ephemeral_m1",
      });
    });

    socket.on("move", (moveData: unknown) => {
      const res = guard.validateAndApplyMove(identity.uid, moveData);
      if (!res.ok) {
        if (res.code !== "rate_limited") {
          socket.emit("moveRejected", {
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

    // M1-C: Reject unvalidated/prototype trades cleanly; never emit false 'tradeExecuted'.
    socket.on("trade", (tradeData: unknown) => {
      const result = guard.validateTradeRequest(identity.uid, tradeData);
      socket.emit("tradeRejected", result);
    });

    // M1-C: Reject unauthorized client world mutation events until authoritative M2/M3 commands exist.
    socket.on("worldModify", () => {
      socket.emit("worldModifyRejected", {
        ok: false,
        code: "unauthorized_world_modify",
        reason: "Direct client world mutations are disabled; authoritative simulation commands arrive in M2/M3.",
      });
    });

    socket.on("disconnect", () => {
      if (guard.disconnectSocket(identity.uid, socket.id)) {
        io.emit("playerLeft", identity.charId);
      }
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT} (M1 auth-hardened, ephemeral session map)`);
  });
}

startServer();
