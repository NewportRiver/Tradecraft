# Tradecraft Survival & Economic Integration Plan

This document outlines the integration of real-life survival mechanics into the **Tradecraft** persistent world, blending elements from Rust, Minecraft, GTA, and Capitalism Lab.

## 1. Core Survival Mechanics (The "Rust" Influence)

### Vitals Management
- **Health**: The player's overall well-being. Reduced by starvation, dehydration, or environmental hazards.
- **Hunger**: Decreases over time. Must be replenished by consuming food.
- **Thirst**: Decreases faster than hunger. Must be replenished by consuming water.
- **Regeneration**: Health regenerates slowly when hunger and thirst are above 80%.

### Resource Gathering
- **Interaction**: Players use the `E` key to interact with resource nodes in the world.
- **Nodes**:
  - **Trees**: Provide Wood.
  - **Rocks**: Provide Stone.
  - **Metal Deposits**: Provide Metal Ore.
- **Tools**: Better tools (Axes, Pickaxes) increase gathering efficiency.

## 2. Persistent World & Building (The "Minecraft/GTA" Influence)

### Base Construction
- **Persistence**: Bases built by players remain in the world and are saved to the database.
- **Protection**: Bases serve as safe storage for assets and resources.
- **Upgrading**: Use gathered resources to reinforce structures.

### Urban Environment
- **Safe Zones**: Trading hubs where combat and survival decay are reduced.
- **Industrial Zones**: High-resource areas with increased risks.

## 3. Economic Integration (The "Capitalism Lab" Influence)

### Resource Trading
- Gathered resources (Wood, Stone, Metal) can be sold on the **Global Exchange**.
- Resource prices fluctuate based on supply and demand within the persistent world.

### Asset Management
- **Inventory**: Players must manage limited storage space for both survival items and trading assets.
- **Logistics**: Transporting large quantities of resources between zones requires planning.

## 4. Implementation Roadmap

### Phase 1: Vitals & Basic Gathering (Completed)
- [x] Define survival types and interfaces.
- [x] Implement Health, Hunger, and Thirst decay logic.
- [x] Create survival HUD for real-time monitoring.
- [x] Spawn resource nodes in the 3D world.
- [x] Implement basic gathering interaction (`E` key).

### Phase 2: Crafting & Storage
- [ ] Implement a crafting menu for tools and survival items.
- [ ] Add storage containers for persistent resource saving.
- [ ] Implement food and water consumption.

### Phase 3: Advanced Building & Stability
- [ ] Add foundation-based building system.
- [ ] Implement structural integrity and decay.
- [ ] Add "Tool Cupboards" for base ownership.

### Phase 4: Full Economic Integration
- [ ] Link resource quantities to the Global Exchange prices.
- [ ] Implement resource-based manufacturing (turning raw metal into tradable assets).
