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
├── package-lock.json
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── firebase.ts
    ├── index.css
    ├── main.tsx
    └── game/
        └── engine.ts
```

## Description of Key Files

- **`App.tsx`**: Main React component containing the UI, HUD, and game loop integration.
- **`server.ts`**: Express server handling API routes, Socket.io connections, and Vite middleware.
- **`src/game/engine.ts`**: Core game engine using Three.js for rendering and Cannon.js for physics.
- **`firestore.rules`**: Security rules for the Firebase database.
- **`firebase-blueprint.json`**: Data structure definition for the project.
- **`firebase.ts`**: Firebase initialization and configuration.
- **`vite.config.ts`**: Vite configuration for building and serving the application.
