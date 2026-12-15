# Changelog

All notable changes to the **Tradecraft** project will be documented in this file.

---

## [1.5.0] - 2026-03-23

### 🚀 Added
- **Survival Vitals**: Implemented Health, Hunger, and Thirst systems with real-time decay and regeneration logic.
- **Survival HUD**: Added a dedicated vitals panel to the HUD for monitoring player well-being.
- **Resource Gathering**:
  - Procedural spawning of Wood (Trees), Stone (Rocks), and Metal resource nodes.
  - Interactive gathering mechanic using the `E` key.
  - Visual feedback for gathering (scaling nodes).
- **Survival Documentation**: Created `SURVIVAL_PLAN.md` to outline the integration of survival, building, and economic mechanics.
- **Unreal Engine Research**: Created `UNREAL_MIGRATION.md` to document the strategy for transitioning the project to Unreal Engine 5 using C++ and Blueprints.

### 🛠️ Technical Changes
- **`src/types.ts`**: Defined new interfaces for `PlayerVitals`, `InventoryItem`, and `ResourceNode`.
- **`src/game/engine.ts`**: Added `resourceNodes` management, `interact()` logic, and procedural resource spawning.
- **`src/App.tsx`**: Implemented vitals decay interval, HUD components for bars, and inventory update logic for gathered resources.

---

## [1.4.0] - 2026-03-21

### 🚀 Added
- **Project Rebranding**: Officially renamed the project from **TerraTrade** to **Tradecraft**. Updated all documentation, metadata, and package configurations to reflect the new name.

---

## [1.3.9] - 2026-03-20

### 📝 Documentation
- **README Overhaul**: Updated `README.md` with detailed control instructions (desktop vs mobile), updated project structure, and links to the new `changelog.md` and `buglog.md` files.

---

## [1.3.8] - 2026-03-20

### 🚀 Added
- **Bug Tracking**: Created `buglog.md` to systematically track all identified bugs, their status, and the fixes applied to the project.

---

## [1.3.7] - 2026-03-20

### 🔧 Fixed
- **Mobile UI Layout**: Moved the virtual joystick and hammer button to the bottom-right and arranged them horizontally to match the user's preferred layout.

---

## [1.3.6] - 2026-03-20

### 🔧 Fixed
- **UI Overlap Fix**: Moved mobile controls (joystick and build button) higher (`bottom-24`) to prevent them from overlapping with the docked bottom hotbar on mobile devices.

---

## [1.3.5] - 2026-03-20

### 🔧 Fixed
- **Hotbar Docking**: Moved the hotbar (bottom menu) to the very bottom of the screen (`bottom-0`) and adjusted its styling (top/side borders only) to create a docked appearance.

---

## [1.3.4] - 2026-03-20

### 🔧 Fixed
- **Hotbar Position**: Moved the hotbar (bottom menu) down by one block (`bottom-6`) for better vertical alignment on mobile devices.

---

## [1.3.3] - 2026-03-20

### 🔧 Fixed
- **UI Layout Optimization**:
  - Moved mobile controls (joystick and build button) to the bottom-left to prevent overlap with the centered hotbar.
  - Raised the hotbar position (`bottom-10`) to ensure it's not cut off by mobile browser navigation bars.
  - Reduced hotbar and icon sizes slightly for better fit on small screens.
  - Adjusted HUD and sidebar margins to maximize usable screen space.

---

## [1.3.2] - 2026-03-20

### 🔧 Fixed
- **Console Initial State**: Set the system console/terminal to start closed by default to reduce UI clutter on initial load.

---

## [1.3.1] - 2026-03-20

### 🚀 Added
- **Functional Hotbar Selection**:
  - Hotbar slots are now clickable/selectable.
  - Added visual highlighting for the selected slot.
  - Icons now dim when their slot is not selected.

### 🔧 Fixed
- **Mobile Control Positioning**:
  - Shifted mobile controls further left (`right-48`) to ensure zero overlap with the sidebar menu on all mobile aspect ratios.

---

## [1.3.0] - 2026-03-20

### 🚀 Added
- **Minecraft-style Hotbar**:
  - Added a 9-slot hotbar at the bottom center of the screen.
  - Includes icons for Hammer, Shield, and Market in the first three slots.
  - Visual feedback for selected slots and hover states.
- **Improved Mobile Layout**:
  - Shifted the mobile joystick and build button to the left (`right-28`) to prevent overlap with the sidebar menu.

### 🔧 Fixed
- **UI Overlap**: Resolved issue where mobile controls were obscuring the sidebar menu on smaller screens.

---

## [1.2.0] - 2026-03-20

### 🚀 Added
- **Functional Sidebar Menu**:
  - Implemented state and modals for all sidebar buttons: Market, Defense, Base, Assets, Console, and Settings.
  - Added `Defense Systems` modal with shield status and upgrade options.
  - Added `Base Management` modal with power and integrity stats.
  - Added `Asset Inventory` modal to view player holdings.
  - Added `System Settings` modal for API configuration.
  - Implemented toggle functionality for the `System Log` terminal via the Console button.

### 🔧 Fixed
- **Menu Button Logic**: Separated the Console and Settings buttons which were previously linked to the same state.
- **UI Animations**: Added `AnimatePresence` and `motion` transitions for the terminal and all new modals.

---

## [1.1.0] - 2026-03-20

### 🚀 Added
- **Project Documentation**:
  - Created `schema.md` to document the project's file structure.
  - Created `README.md` with a GitHub-style overview, installation guide, and tech stack details.
  - Created `improve.md` outlining future debugging, feature enhancements, and AI integrations.
- **System Monitoring**:
  - Added real-time initialization logs to the in-game terminal (e.g., "Initializing engine...", "World generated").

### 🔧 Fixed
- **Graphics Rendering Issue**:
  - Resolved "black screen" bug by implementing robust initialization in `GameEngine`.
  - Added fallback sizing for the 3D renderer using `window.innerWidth/Height`.
  - Implemented `ResizeObserver` for dynamic canvas scaling.
  - Added an initial `renderer.render()` call to ensure graphics appear immediately on load.
- **UI Layering (Z-Index)**:
  - Fixed issue where UI elements were being obscured or interfering with the 3D scene.
  - Set 3D canvas to `z-index: 0`.
  - Set HUD, Sidebar, Mobile Controls, and Terminal to `z-index: 10`.
- **Visual Clarity**:
  - Adjusted ambient and directional light intensity for better visibility.
  - Changed scene background to a high-contrast dark color (`0x0a0a0a`).

### 🛠️ Technical Changes
- **`App.tsx`**:
  - Added `setTerminalOutput` calls during the engine setup phase.
  - Applied Tailwind `z-index` classes to all major UI containers.
- **`src/game/engine.ts`**:
  - Updated `PerspectiveCamera` aspect ratio calculation.
  - Added absolute positioning and `inset-0` styling to the canvas element.
  - Enabled `alpha: true` in `WebGLRenderer` for better layer blending.

---

## [1.0.0] - 2026-03-20

### 🎉 Initial Release
- Core 3D engine with Three.js.
- Physics simulation with Cannon-es.
- Real-time multiplayer synchronization via Socket.io.
- Basic base-building and trading mechanics.
- Mobile-responsive HUD and virtual joystick.
- Firebase Authentication and Firestore integration.
