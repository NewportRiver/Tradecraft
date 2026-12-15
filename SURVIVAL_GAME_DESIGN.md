# Open-World Survival Gameplay Design (SURVIVAL-R001)

> **DOCUMENT STATUS: PRELIMINARY RESEARCH DRAFT (v0.1 — Research & Planning Only; Not Yet Approved for Implementation)**  
> **Developer:** Newport River Company  
> **Project:** TerraTrade / Dimensius Unified Persistent Civilization Simulation  
> **Design Designation:** `SURVIVAL-R001`  
> **Scope Constraint:** Evaluates open-world survival gameplay inspired by *Rust*, *DayZ*, *Minecraft*, and *EVE Online* strictly as design references while preserving all **Ten Fundamental Laws of Dimensius**, multi-perspective parity (`2D`, `3D Overhead`, `3D Third-Person`, `3D First-Person`), sanctuary protections, and offline character safety.

---

## 1. Unified Design Vision

Players enter a single persistent, geographically grounded world (beginning in the Newport River coastal region) with **one character, one physical inventory, one financial ledger (`µDIM`), and one persistent physical reality** across all visual perspectives.

* **From *Rust*** *(design principles only)*: Tangible resource gathering, blueprint-and-socket base construction, tool tiers, cooperative clan/settlement building, and meaningful territorial risk in frontier zones.
* **From *DayZ*** *(design principles only)*: Grounded physiological needs (hydration, nutrition, thermal exposure, stamina/fatigue, treatable injuries), clothing insulation, encumbrance, scavenging, and immersive first-person/third-person world presence.
* **From *Minecraft*** *(design principles only)*: Direct terrain modification (excavation and filling), deterministic material transformation, and open-ended structural engineering.
* **From *EVE Online*** *(design principles only)*: True player-driven regional markets, non-teleporting physical freight logistics, industrial supply chains, corporate/business specialization, and political territory governance.

---

## 2. Five-Stage Non-Linear Civilization Progression Framework

Players are **never forced** through a linear tech tree or single playstyle. A newcomer may live self-sufficiently in the woods, immediately take paid employment in an established player town, specialize in hauling/logistics, or co-found a frontier guild.

| Stage | Core Focus | Representative Player Activities | Cooperative & Specialization Paths |
| :--- | :--- | :--- | :--- |
| **1. Survival** | Food, clean water, warmth, basic shelter, health & starter tools | Foraging, harvesting wood/stone/clay, purifying Newport River water, building campfires & lean-to/plank shelters, crafting stone/wood/iron tools, treating cold/exhaustion/minor wounds. | Lone survivalist, guide/medic, coastal forager, hired laborer for established settlers. |
| **2. Establishment** | Permanent housing, storage, agriculture, crafting stations & property | Multilayer non-cubic homes (foundations, floors, walls, roofs, lockable doors), persistent storage chests/lockers, soil preparation & crop farming, workbenches & furnaces, registered land parcels. | Carpenter, mason, farmer, blacksmith, landlord, local supplier. |
| **3. Development** | Machinery, energy, industrial production & physical transportation | Waterwheels/generators/fuel refining, sawmills, smelters, automated conveyors/workshops, handcarts, boats (Newport River), and wheeled vehicles moving bulk tonnage. | Mechanical engineer, smelter operator, shipbuilder, road/bridge builder, quarry operator. |
| **4. Commerce** | Businesses, payroll/labor, regional markets, contracts & logistics | Player-run shops and warehouses, hauling contracts (Law 8 non-teleporting cargo), regional supply/demand pricing (`RegionalFactors`), insured freight, employment wages settled in balanced `µDIM`. | Merchant, freight hauler, banker/broker (simulated `µDIM` only), factory owner, contractor. |
| **5. Civilization** | Settlements, governance, public infrastructure, alliances & defense | Municipal charters, public roads/docks/power grids, taxation (`taxRateBps`), jurisdictional law & sanctuary borders, regional alliances, and defensive fortifications/patrols. | Mayor/council, civic engineer, quartermaster, regional diplomat, frontier defender. |

---

## 3. Core Survival Gameplay Systems (Implemented vs. Proposed)

Each system below explicitly distinguishes **what exists today** in TerraTrade, Dimensius, or Reference A/B versus **what is proposed** for the unified simulation.

| Gameplay System | Current Implemented Baseline | Proposed Unified Design (Perspective-Independent) | Law Conservation & Parity Alignment |
| :--- | :--- | :--- | :--- |
| **Character Movement** | Dimensius: 2D `0.28m` AABB, attribute speed `3.2 + end*0.14 m/s`. TerraTrade: Cannon-es walk/jump. Ref A: 2D fixed-timestep + prediction. Ref B: Unity `Rigidbody` `FixedUpdate`. | Authoritative canonical 3D kinematic controller (`East=+X, North=+Y, Up=+Z`) with walk, sprint, crouch/sneak, jump, step-up, and encumbrance speed curve computed in Layer 3. | Identical speed/reach in 2D, 3D Overhead, 3rd-Person, and 1st-Person. |
| **Cameras (1P / 3P / 2D)** | TerraTrade: fixed chase 3D. Dimensius: Phaser 2D overhead. Ref B: clamped-pitch 1P camera. | `PerspectiveManager` switching smoothly between Phaser 2D overhead (with Z-slice), 3D overhead construction, 3D third-person shoulder/orbit, and 3D first-person (`-85°..+85°` pitch clamp). | Pure Layer 1 presentation; never alters simulation reach, stealth detection, or fog-of-war authority. |
| **Hunger & Thirst** | TerraTrade: client-only timer (`App.tsx:135`). Ref B: `PlayerNeeds.cs` float decay. Ref A: `clean-water` consumable. | Server-authoritative integer `permille` (`0..1000`) & caloric/hydration mass consumption. Consuming food/water transfers exact mass/elements (`H, O, C, ...`) from `inv:<charId>` into `env:atmosphere` / `waste:bio` (Law 1). | Zero client-side decay authority; food/water never vanish unaccounted. |
| **Stamina & Fatigue** | Ref B: `sleep` need in `PlayerNeeds.cs`. Ref A: `infinite-run` / sprint modifiers. | Integer stamina (`0..1000`) depleted by sprinting, swinging tools, swimming, and hauling heavy mass; long-term fatigue (`0..1000`) recovered via resting/sleeping inside shelter (no global multiplayer time-skip). | Driven by Dimensius `end` (endurance) + carried mass ratio (`massMg / carryCapMg`). |
| **Temperature & Exposure** | Not yet implemented in TerraTrade, Dimensius, Ref A, or Ref B. | Ambient regional temperature + diurnal curve (`DayNight`), wind/rain wetness, water immersion chill, shelter enclosure bonus, campfire radiant heat radius, and clothing thermal insulation (`clo` integer). | Campfire heat requires burning accounted `wood`/`charcoal` + `oxygen` → `co2` + `ash` (Law 1 & Law 5). |
| **Health, Injuries & Disease** | TerraTrade: client health bar. Ref A: `bandage`, `pain-pills`, `poison`. Ref B: `health`, `DamageIndicator`. | Authoritative health (`0..1000`) plus typed status conditions (`bleeding`, `hypothermia`, `hyperthermia`, `dehydration`, `fracture`, `waterborne_illness`) treatable with crafted medical items (`bandage`, `clean_water`, `splint`). | Medical items are crafted from accounted materials (`cloth`, `wood`, `water`). |
| **Clothing & Equipment** | Ref A: armor equipment slots + `miners-hat`, `forager_wraps`, `tracker_boots`. Dimensius: cosmetic `appearance`. | Dedicated equipment slots (`head`, `torso`, `legs`, `feet`, `hands`, `back`, `tool_main`, `light_offhand`) providing insulation, waterproofness, carry capacity, armor, and light radius. | Equipped items remain accounted physical lots owned by `charId` (never duplicated on equip/unequip). |
| **Inventory Weight & Volume** | Dimensius: exact `mg` mass capacity `carryCapMg(attrs)`. Ref A: fixed slot grid + bag/bank. Ref B: 12-slot `Inventory.cs`. | Hybrid **Mass (`mg`) + Volume (`mL`)** constraint per container/character (`inv:<charId>`), preserving Dimensius's exact `mg` elemental accounting while preventing carrying 200 m³ of feathers in a pocket. | Single unified inventory ledger across 2D, 3D, bags, lockers, and vehicle cargo holds. |
| **Resource Gathering & Tool Durability** | Dimensius: `world.dig()` exact `mg` transfer (`DIM-M1-006` tools pending). Ref B: `EquipTool` + `Resources.Gather()`. | Gathering requires appropriate tool tier (`axe`, `pickaxe`, `shovel`, `bucket`), consumes stamina, and applies integer durability wear (`wearPermille`); worn tools can be repaired or scrapped/recycled (`recoverBps`). | Tool wear transfers abraded mass/scraps to `waste:world` or repair materials on maintenance (Law 1). |
| **Crafting & Manufacturing** | Dimensius: 6 element-balanced recipes + furnace proximity. Ref A: `workbench`, `forge`, `chemistry-table` + 8 professions. Ref B: `CraftingTable`. | Extend Dimensius's `Recipe` registry with tiered stations (`campfire`, `workbench`, `furnace`, `chemistry_table`, `sawmill`, `loom`) and profession skill progression without ever breaking element-balance validation. | Every recipe passes `validateRecipe()` (`Σ elements_in === Σ elements_out`). |
| **Building Placement, Snapping & Structural Support** | M1: `SpatialIndex3D` non-cubic bounds. Ref B: `EquipBuildingKit` + `buildingPreview` ghost. Ref A: `placeable` + `wall` tiers 1–3. | Socket/grid snapping with green/red client ghost preview (`Layer 1/2`), authoritative `SpatialIndex3D` + support-load graph validation (`Layer 3`), and atomic staged construction/demolition transactions. | Fixes `DIM-M1-007` (walls on floors); rejected placement consumes `0 mg`. |
| **Sleeping & Shelter** | Ref B: `Bed.cs` (single-player time skip). Ref A: `campsite-fire` respawn bind. | **Multiplayer-Safe Rest**: Sleeping in a bed/tent inside an enclosed shelter accelerates real-time fatigue/health/warmth recovery and optionally binds a respawn point—**never** skips global world clock. | Preserves persistent multi-user world clock (Law 3). |
| **Swimming & Underwater** | Ref B: visual URP underwater effect only. Dimensius: water tile (`DIM-M1-001`). | Buoyancy/swim state when `waterSurfaceZMm - characterZMm > chestDepthMm`, breath/oxygen gauge (`0..1000`), wet-clothing thermal penalty, and underwater camera tint/fog in Three.js + depth shading in Phaser 2D. | Uses canonical `waterSurfaceZMm` & `surfaceZMm` (negative Z supported). |
| **Wildlife & NPC Behavior** | Ref A: `ai-state-machine`, `ai-threat-scorer`, `dialogue-survivor-npc`, `merchant`. Ref B: `NPC.cs` (`Passive`/`Scared`/`Aggressive`). | Ecological regional wildlife (deer/rabbits/fish/boars/bears/wolves) with finite carrying capacity and accounted organic yields (`meat`, `hide`, `bone`) plus settlement NPCs (guides/clerks/guards) obeying sanctuary laws. | Wildlife biomass draws from regional ecosystem accounts so hunting cannot infinitely mint matter. |
| **Combat, Defense & Hazards** | TerraTrade: defense UI mockup. Ref A: melee/ranged/traps/sentries. Ref B: `Cactus`, `Campfire` burn, `EquipTool` melee. | Server-authoritative melee/ranged hit validation, environmental hazards (fire, hypothermia, drowning, fall damage, toxic fumes), and jurisdictional combat rules (blocked in sanctuaries; opt-in/governed in frontiers). | Ammunition/trap construction consumes accounted metal/wood/chemical lots. |
| **Looting, Scavenging & Vehicles** | Ref A: `scavenge-decal`, `crate`, `car` entity. | Scavenging draws from finite regional ruin/salvage discovery tables (Law 9 single-discovery semantics, no infinite respawn exploits); vehicles (handcarts, boats, trucks) are physical `ContainerEntity` + propulsion entities burning accounted fuel (`wood`/`charcoal`/`fuel`). | Enforces Law 8 (cargo moves physically with vehicle coordinates). |
| **Multiplayer Cooperation & Territory** | Dimensius `expansion.md`: AO + parcels + `OwnerRecord`. Ref A: `auction-house`, `bank`, `locker`. | Shared permission groups (clan/company/municipality), land parcels with upkeep/taxes in `µDIM`, shared storage permissions, and cooperative construction contributions. | Ownership & permissions enforced server-side in Layer 3 (Law 6). |

---

## 4. Sanctuary & Offline Character Protection Policy (Mandatory Guardrails)

Per Newport River Company directives, **Rust-style offline raiding** and **DayZ-style permanent character death (permadeath)** are **explicitly NOT adopted** by default:

1. **Sanctuary Regions (e.g., Newport Community Sanctuary)**:
   * Player-versus-player combat, unauthorized structure damage, and theft are **hard-blocked** in Layer 3 simulation logic.
   * Survival decay (hunger, thirst, thermal stress) continues at reduced/sheltered rates inside safe inns/homes so newcomers can learn without punitive griefing.
2. **Offline Character & Property Protection**:
   * Logging out removes the character's physical vulnerability body after a short combat-safe grace period (configurable, default `30 s` outside active combat; instant inside sanctuaries).
   * Offline characters pause starvation/dehydration/hypothermia death while preserving persistent location, inventory, structures, and contracts.
   * Owned structures cannot be raided offline; any future frontier conflict or siege mechanics require a separate explicit governance/design approval and opt-in jurisdictional flagging (M4/M5+).
3. **Incapacitation vs. Permadeath**:
   * Reaching `0` health triggers **incapacitation / medical rescue / respawn at bound bed or sanctuary clinic** with temporary recovery debuffs and configurable frontier item drop rules—**never** permanent character deletion, attribute wipe, or permanent loss of registered property/deeds/`µDIM` accounts.
