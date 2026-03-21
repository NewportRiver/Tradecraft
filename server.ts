import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Game state
  const players: Record<string, any> = {};
  const worldObjects: any[] = [];

  io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    socket.on("join", (playerData) => {
      players[socket.id] = {
        id: socket.id,
        position: playerData.position || { x: 0, y: 0, z: 0 },
        rotation: playerData.rotation || { x: 0, y: 0, z: 0 },
        name: playerData.name || "Unknown",
        currency: 1000,
      };
      socket.broadcast.emit("playerJoined", players[socket.id]);
      socket.emit("init", { players, worldObjects });
    });

    socket.on("move", (moveData) => {
      if (players[socket.id]) {
        players[socket.id].position = moveData.position;
        players[socket.id].rotation = moveData.rotation;
        socket.broadcast.emit("playerMoved", {
          id: socket.id,
          position: moveData.position,
          rotation: moveData.rotation
        });
      }
    });

    socket.on("disconnect", () => {
      console.log("Player disconnected:", socket.id);
      delete players[socket.id];
      io.emit("playerLeft", socket.id);
    });

    // Stock trading events
    socket.on("trade", (tradeData) => {
      // Handle trade logic here
      console.log("Trade request:", tradeData);
      io.emit("tradeExecuted", tradeData);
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
