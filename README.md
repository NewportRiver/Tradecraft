# 🌍 TerraTrade

TerraTrade is a high-performance, real-time 3D trading and base-building simulation. Players navigate a procedurally generated industrial landscape, trade simulated assets, and construct bases in a shared multiplayer environment.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Three.js](https://img.shields.io/badge/Three.js-r183-black?logo=three.js)
![Socket.io](https://img.shields.io/badge/Socket.io-4.8-black?logo=socket.io)

---

## 🚀 Features

- **Real-time 3D Engine**: Built with `Three.js` and `Cannon-es` for physics-based movement and collision.
- **Multiplayer Connectivity**: Real-time player synchronization using `Socket.io`.
- **Dynamic Trading System**: A simulated market interface for trading assets and monitoring balances.
- **Base Building**: Interactive construction system allowing players to deploy blocks in the 3D world.
- **Mobile-First Design**: Full touch support with a virtual joystick and optimized HUD for mobile devices.
- **System Console**: Integrated terminal for executing commands and monitoring system status.
- **Firebase Integration**: Secure authentication and data persistence via Google Cloud.

---

## 🎮 Controls

### Desktop
- **WASD / Arrow Keys**: Move player character.
- **Space**: Jump.
- **1-9**: Select hotbar slot.
- **Click**: Interact / Place block (when hammer is selected).

### Mobile
- **Virtual Joystick**: Move player character (bottom-right).
- **Hammer Button**: Place block at current position (bottom-right).
- **Hotbar**: Tap slots at the bottom to switch tools.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, Tailwind CSS 4, Framer Motion.
- **3D/Physics**: Three.js, Cannon-es.
- **Backend**: Node.js, Express, Socket.io.
- **Database/Auth**: Firebase (Firestore & Authentication).
- **Build Tool**: Vite, esbuild.

---

## 📦 Dependencies

The project relies on several key libraries:

- `three`: 3D rendering.
- `cannon-es`: Physics engine.
- `socket.io` & `socket.io-client`: Real-time communication.
- `firebase`: Authentication and database services.
- `framer-motion`: UI animations and transitions.
- `lucide-react`: Icon system.

---

## ⚙️ Environment Variables

To run this project, you will need to add the following environment variables to your `.env` file:

```env
# Required for Gemini AI API calls
GEMINI_API_KEY="your_gemini_api_key"

# The URL where the app is hosted (injected automatically in AI Studio)
APP_URL="your_app_url"
```

### Firebase Configuration
Firebase settings are automatically managed via `firebase-applet-config.json`. To provision a new project, use the `set_up_firebase` tool in AI Studio.

---

## 🏃 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/terratrade.git
   cd terratrade
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Build for production:
   ```bash
   npm run build
   npm start
   ```

---

## 📂 Project Structure

For a detailed breakdown of the file structure, please refer to [schema.md](./schema.md).

```text
/
├── server.ts          # Express & Socket.io Server
├── vite.config.ts     # Build Configuration
├── changelog.md       # Project history and updates
├── buglog.md          # Bug tracking and fixes
└── src/
    ├── App.tsx        # Main Application Logic
    ├── game/
    │   └── engine.ts  # Core 3D Engine
    └── firebase.ts    # Firebase Initialization
```

---

## 📝 Logs

- **[Changelog](./changelog.md)**: Detailed history of all versions and changes.
- **[Bug Log](./buglog.md)**: Tracking of identified bugs and their current status.

---

## 🤝 Contributing

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
