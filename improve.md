# 🚀 Future Improvements & Debugging Guide

This document outlines the roadmap for enhancing **TerraTrade**, addressing potential technical debt, and integrating advanced features.

---

## 🛠️ Debugging & Technical Debt

### 1. Multiplayer Synchronization
- **Issue**: Current movement synchronization is basic (emit on move). This can lead to "rubber-banding" or jitter under high latency.
- **Improvement**: Implement **Client-Side Prediction** and **Server Reconciliation**. Use interpolation for remote players to ensure smooth visual movement even with packet loss.
- **Tools**: Monitor `socket.io` latency using the built-in `ping` events.

### 2. Physics & Graphics Desync
- **Issue**: The physics engine (`Cannon-es`) and the renderer (`Three.js`) run on the main thread. Heavy calculations can cause frame drops.
- **Improvement**: Move physics calculations to a **Web Worker**. This keeps the UI responsive even during complex collisions or large-scale building operations.

### 3. Mobile Performance
- **Issue**: High-poly models or complex shaders can drain battery and reduce FPS on older mobile devices.
- **Improvement**: Implement a **Level of Detail (LOD)** system. Reduce the complexity of distant buildings and disable expensive post-processing (like bloom or SSAO) on mobile browsers.

---

## 🌟 Feature Enhancements

### 1. Advanced Base Building
- **New Blocks**: Add specialized blocks like power generators, defensive turrets, and storage containers.
- **Blueprints**: Allow players to save and share base designs as JSON "blueprints."
- **Resource Gathering**: Integrate a mining system where players can extract materials from the environment to fund their construction.

### 2. Dynamic Economy
- **Market Fluctuations**: Implement a server-side algorithm that adjusts asset prices based on player supply and demand.
- **Trading Hubs**: Create physical locations in the 3D world where players must go to execute large trades.

### 3. Visual Polish
- **Skybox & Atmosphere**: Add a dynamic day/night cycle with changing light colors and a star-filled skybox.
- **Shaders**: Use custom GLSL shaders for water effects, holographic UI elements, and building "ghost" previews.
- **Post-Processing**: Integrate `EffectComposer` for bloom, film grain, and color grading to enhance the "industrial/cyberpunk" aesthetic.

---

## 🤖 AI & External Integrations

### 1. Gemini-Powered NPCs
- **Integration**: Use the `@google/genai` SDK to create intelligent NPCs that can trade with players, give quests, or provide market insights based on real-time game data.
- **Dynamic Events**: Let Gemini generate "World Events" (e.g., "A solar flare has disrupted electronics, doubling the price of Copper") that affect the game world.

### 2. Persistent Storage (Firestore)
- **Base Persistence**: Currently, buildings are only stored in server memory. Integrate **Cloud Firestore** to save player bases permanently so they persist across server restarts.
- **Player Profiles**: Store player inventory, currency, and achievements in Firestore.

### 3. Voice Chat (Live API)
- **Integration**: Use the **Gemini Live API** to enable real-time voice communication between players, or between players and AI assistants, with low-latency spatial audio.

---

## 📈 Scalability

### 1. Room System
- **Current State**: All players are in one global world.
- **Improvement**: Implement "Rooms" or "Instances" in `Socket.io` to handle hundreds of players by splitting them into different geographical sectors or game sessions.

### 2. Asset Optimization
- **GLB/GLTF**: Move from procedural primitives to optimized GLB models. Use texture atlasing to reduce draw calls.
- **Compression**: Use Draco compression for 3D models to speed up initial load times.
