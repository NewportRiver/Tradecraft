import { describe, expect, it } from "vitest";
import {
  NEWPORT_NC_ORIGIN,
  SpatialIndex3D,
  canonicalMmToMeters,
  canonicalTileToDimensiusLegacy,
  dimensiusFacingToYawDeg,
  dimensiusLegacyTileToCanonical,
  forwardXYToYawDeg,
  localEnuToWgs84,
  makeAabbFromBottomCenter,
  metersToCanonicalMm,
  phaser2DToSim,
  simToPhaser2D,
  simToThree,
  simToUnrealCm,
  threeRotYRadToYawDeg,
  threeToSim,
  unrealCmToSim,
  wgs84ToLocalEnu,
  yawDegToDimensiusFacing,
  yawDegToForwardXY,
  yawDegToThreeRotYRad,
} from "../packages/simulation-core/src/index";

describe("M1 Canonical Coordinates & Orientation Adapters", () => {
  it("enforces approved clockwise yaw convention: N=0°, E=90°, S=180°, W=270°", () => {
    const cases: Array<[number, number, number]> = [
      [0, 0, 1],     // North (+Y)
      [90, 1, 0],    // East (+X)
      [180, 0, -1],  // South (-Y)
      [270, -1, 0],  // West (-X)
    ];
    for (const [deg, ex, ey] of cases) {
      const f = yawDegToForwardXY(deg);
      expect(f.dx).toBeCloseTo(ex, 10);
      expect(f.dy).toBeCloseTo(ey, 10);
      expect(forwardXYToYawDeg(ex, ey)).toBeCloseTo(deg, 10);
    }
  });

  it("preserves Dimensius sprite orientation (0=S, 1=N, 2=W, 3=E) without modifying legacy data", () => {
    expect(yawDegToDimensiusFacing(0)).toBe(1);   // North
    expect(yawDegToDimensiusFacing(90)).toBe(3);  // East
    expect(yawDegToDimensiusFacing(180)).toBe(0); // South
    expect(yawDegToDimensiusFacing(270)).toBe(2); // West

    expect(dimensiusFacingToYawDeg(1)).toBe(0);
    expect(dimensiusFacingToYawDeg(3)).toBe(90);
    expect(dimensiusFacingToYawDeg(0)).toBe(180);
    expect(dimensiusFacingToYawDeg(2)).toBe(270);
  });

  it("round-trips fractional & negative-Z coordinates across Three.js, Phaser 2D, and UE5 adapters", () => {
    const pt = { x: 14.375, y: 19.625, z: -12.45 };
    const floatingOrigin = { x: 10, y: 15, z: 0 };

    // Three.js (East=+X, Up=+Y, South=+Z)
    const t = simToThree(pt, floatingOrigin);
    expect(t).toEqual({ x: 4.375, y: -12.45, z: -4.625 });
    expect(threeToSim(t, floatingOrigin)).toEqual(pt);
    expect(threeRotYRadToYawDeg(yawDegToThreeRotYRad(90))).toBeCloseTo(90, 10);
    expect(threeRotYRadToYawDeg(yawDegToThreeRotYRad(270))).toBeCloseTo(270, 10);

    // Phaser 2D (East=+X px, South=+Y px, TS=16)
    const p2 = simToPhaser2D(pt, 16);
    expect(p2.wx).toBeCloseTo(14.375 * 16, 10);
    expect(p2.wy).toBeCloseTo(-19.625 * 16, 10);
    expect(p2.zM).toBe(-12.45);
    const back2 = phaser2DToSim(p2.wx, p2.wy, p2.zM, 16);
    expect(back2.x).toBeCloseTo(pt.x, 10);
    expect(back2.y).toBeCloseTo(pt.y, 10);
    expect(back2.z).toBeCloseTo(pt.z, 10);

    // Legacy tile Y inversion round-trip
    const canTile = dimensiusLegacyTileToCanonical(3, -5);
    expect(canonicalTileToDimensiusLegacy(canTile.tx, canTile.ty)).toEqual({ tx: 3, tyDim: -5 });

    // Unreal Engine 5 (cm)
    const ue = simToUnrealCm(pt);
    expect(unrealCmToSim(ue)).toEqual(pt);

    // Millimeter quantization
    const mm = metersToCanonicalMm(pt);
    expect(canonicalMmToMeters(mm)).toEqual(pt);
  });

  it("round-trips WGS84 <-> Newport, NC local ENU with sub-millimeter precision", () => {
    const local = { x: 1250.425, y: -840.125, z: -4.5 };
    const wgs = localEnuToWgs84(local, NEWPORT_NC_ORIGIN);
    const back = wgs84ToLocalEnu(wgs, NEWPORT_NC_ORIGIN);
    expect(back.x).toBeCloseTo(local.x, 6);
    expect(back.y).toBeCloseTo(local.y, 6);
    expect(back.z).toBeCloseTo(local.z, 6);
  });
});

describe("M1 Lightweight 3D Spatial Occupancy & Multilayer Construction Validation", () => {
  const flatTerrain = () => ({ surfaceZ: 0, waterSurfaceZ: null, traversable: true });

  it("supports non-cubic dimensions (<1m and >1m) and allows placing a wall directly on top of a constructed floor", () => {
    const index = new SpatialIndex3D();

    // 1. Place a thin non-cubic plank floor (2.0m x 2.0m x 0.15m) resting on ground z = 0
    const floor = {
      id: "struct_floor_1",
      layer: "floor" as const,
      bounds: makeAabbFromBottomCenter({ x: 5, y: 5, z: 0 }, { widthX: 2.0, depthY: 2.0, heightZ: 0.15 }),
      solid: true,
      supportsLayers: ["wall", "furniture", "door", "machinery"] as const as ("wall" | "furniture" | "door" | "machinery")[],
      floorIndex: 0,
    };
    const floorRes = index.validatePlacement(floor, { terrain: flatTerrain, requireSupport: true });
    expect(floorRes.ok).toBe(true);
    expect(floorRes.supportedBy).toBe("terrain");
    index.add(floor);

    // 2. Place a non-cubic 0.2m-thick, 2.0m-long, 2.8m-tall wall resting ON TOP of the floor (z = 0.15)
    const wall = {
      id: "struct_wall_1",
      layer: "wall" as const,
      bounds: makeAabbFromBottomCenter({ x: 5, y: 5.9, z: 0.15 }, { widthX: 2.0, depthY: 0.2, heightZ: 2.8 }),
      solid: true,
      floorIndex: 0,
    };
    const wallRes = index.validatePlacement(wall, { terrain: flatTerrain, requireSupport: true });
    expect(wallRes.ok).toBe(true);
    expect(wallRes.supportedBy).toBe("structure");
    index.add(wall);

    // 3. Reject an overlapping solid machine intersecting the wall volume
    const machineOverlap = {
      id: "struct_machine_overlap",
      layer: "machinery" as const,
      bounds: makeAabbFromBottomCenter({ x: 5, y: 5.9, z: 0.15 }, { widthX: 1.4, depthY: 1.4, heightZ: 1.8 }),
      solid: true,
      floorIndex: 0,
    };
    const overlapRes = index.validatePlacement(machineOverlap, { terrain: flatTerrain, requireSupport: true });
    expect(overlapRes.ok).toBe(false);
    expect(overlapRes.blockingIds).toContain("struct_wall_1");

    // 4. Support negative elevation subterranean utility pipe (z = -2.2m) & 2D elevation slicing
    const pipe = {
      id: "struct_pipe_sub",
      layer: "water_pipe" as const,
      bounds: makeAabbFromBottomCenter({ x: 5, y: 5, z: -2.2 }, { widthX: 0.25, depthY: 4.0, heightZ: 0.25 }),
      solid: false,
      floorIndex: -1,
    };
    expect(index.validatePlacement(pipe, { terrain: flatTerrain, allowSubterranean: true }).ok).toBe(true);
    index.add(pipe);

    expect(index.queryElevationSlice(-3, -1).map((o) => o.id)).toEqual(["struct_pipe_sub"]);
    expect(index.queryElevationSlice(0.2, 2.5).map((o) => o.id)).toEqual(["struct_wall_1"]);
  });
});
