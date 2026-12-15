# Tradecraft: Unreal Engine Migration Strategy

This document outlines the technical roadmap for transitioning the **Tradecraft** persistent world from a web-based (Three.js/React) architecture to **Unreal Engine 5 (UE5)** using C++ and Blueprints.

## 1. Architectural Mapping

| Web Feature | Unreal Engine Equivalent | Implementation Method |
| :--- | :--- | :--- |
| **Rendering** | UE5 Renderer (Lumen/Nanite) | Native |
| **Physics** | Chaos Physics Engine | Native |
| **Player Vitals** | Actor Components / Attributes | C++ (UAttributeComponent) |
| **Inventory** | Data Tables & Actor Components | C++ & Blueprints |
| **Networking** | UE5 Replication / Dedicated Server | Native (Net Driver) |
| **Persistence** | Firebase / Custom REST API | Firebase C++ SDK / VaRest Plugin |
| **UI** | UMG (Unreal Motion Graphics) | Blueprints & CommonUI |

## 2. Core Systems Migration

### A. Survival Vitals (C++ Preferred)
In UE5, vitals should be handled by an **Actor Component** attached to the `Character` class.
- **C++**: Create a `UTradecraftAttributeComponent` to handle Health, Hunger, and Thirst logic. Use `TickComponent` for decay.
- **Blueprints**: Create a HUD Widget that binds to these attributes using **Property Binding** or **Event Dispatchers**.

### B. Resource Gathering (Blueprints & C++)
- **Nodes**: Create a base `AResourceNode` actor.
- **Interaction**: Use the **Enhanced Input System** to map the `E` key to an `Interact` function.
- **Line Tracing**: Perform a `LineTraceByChannel` from the camera to detect nodes.
- **Gathering**: Call a function on the node to reduce its `Amount` and add items to the player's `InventoryComponent`.

### C. Persistent World & Networking
- **Multiplayer**: UE5's built-in replication is significantly more powerful than Socket.io. Use `Replicated` variables for vitals and inventory.
- **Firebase Integration**: Use the **Firebase C++ SDK** to sync player data (Currency, Inventory, Base Position) to Firestore.
- **Dedicated Server**: Host a Linux-based UE5 Dedicated Server to maintain the "Persistent World" state.

## 3. Migration Steps

### Step 1: Project Setup
1. Create a new **C++ Third Person Template** project in UE5.
2. Set up the **Enhanced Input System** for movement and interaction.
3. Integrate the **Firebase SDK** for authentication and data syncing.

### Step 2: Character & Vitals
1. Port the `PlayerVitals` interface from `types.ts` to a C++ Struct (`FPlayerVitals`).
2. Implement the decay logic in a C++ Actor Component.
3. Create a UMG Widget for the HUD (Health bars, Hunger/Thirst icons).

### Step 3: Environment & Resources
1. Use **Nanite** for high-fidelity trees and rocks.
2. Create a "Master Resource Actor" with variants for Wood, Stone, and Metal.
3. Implement the gathering logic using C++ interfaces (`IInteractable`).

### Step 4: UI & Trading
1. Recreate the **Tradecraft** HUD using **CommonUI** for cross-platform support (PC/Console/Mobile).
2. Use **WebRequests** in C++ to fetch real-time stock data (Alpaca API) and display it in-game.

## 4. C++ vs. Blueprints Recommendation

- **Use C++ for**:
  - Core Vitals logic (performance-critical decay).
  - Networking/Replication logic.
  - API integrations (Firebase, Alpaca).
  - Base classes for Actors.
- **Use Blueprints for**:
  - UI (UMG) layout and animations.
  - Visual effects (Niagara) and sound triggers.
  - Rapid prototyping of new resource types.
  - Level design and actor placement.

## 5. Why Migrate?
- **Fidelity**: Move from low-poly web graphics to cinematic realism with Lumen.
- **Scale**: UE5 can handle thousands of persistent actors and complex physics that would crash a browser.
- **Platform Reach**: Easily export to Windows, macOS, PlayStation, Xbox, and high-end Mobile.
