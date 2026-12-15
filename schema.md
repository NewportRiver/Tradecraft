# Project Structure

```text
/
├── .env.example
├── .gitignore
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── SURVIVAL_PLAN.md
├── UNREAL_MIGRATION.md
├── package-lock.json
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── firebase.ts
    ├── types.ts
    ├── index.css
    ├── main.tsx
    └── game/
        └── engine.ts
```

## Description of Key Files

- **`App.tsx`**: Main React component containing the UI, HUD, and game loop integration.
- **`server.ts`**: Express server handling API routes, Socket.io connections, and Vite middleware.
- **`src/game/engine.ts`**: Core game engine using Three.js for rendering and Cannon.js for physics.
- **`src/types.ts`**: Global TypeScript types and interfaces for the game state and survival mechanics.
- **`SURVIVAL_PLAN.md`**: Strategic roadmap for integrating survival, building, and trading.
- **`UNREAL_MIGRATION.md`**: Technical roadmap for transitioning the project to Unreal Engine 5.
- **`firestore.rules`**: Security rules for the Firebase database.
- **`firebase-blueprint.json`**: Data structure definition for the project.
- **`firebase.ts`**: Firebase initialization and configuration.
- **`vite.config.ts`**: Vite configuration for building and serving the application.
