// Approved M1 Lightweight Renderer-Independent 3D Spatial Occupancy & Collision Foundation.
// Pure TypeScript, zero DOM/Three.js/Phaser/Cannon-es/Rapier imports.
// Supports:
//  - Arbitrary fractional non-cubic bounding volumes (smaller or larger than 1 m)
//  - Horizontal and vertical occupancy across negative elevations and multiple floors
//  - Terrain collision & elevation clearance
//  - Multilayer construction (e.g., walls/furniture/doors placed cleanly on constructed floors)
//  - Deterministic construction placement validation

import { LocalCoordM } from "./coordinates";

export type OccupancyLayer =
  | "foundation"
  | "floor"
  | "wall"
  | "roof"
  | "door"
  | "window"
  | "stairs"
  | "furniture"
  | "machinery"
  | "storage"
  | "electrical"
  | "water_pipe"
  | "road"
  | "bridge"
  | "industrial"
  | "actor";

export interface DimensionsM {
  widthX: number;  // East-West extent in meters (e.g., 0.2 m wall, 3.5 m machine)
  depthY: number;  // North-South extent in meters
  heightZ: number; // Vertical height in meters (e.g., 0.15 m floor slab, 2.8 m wall)
}

export interface Aabb3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface SpatialObject {
  id: string;
  layer: OccupancyLayer;
  bounds: Aabb3D;
  solid: boolean;
  supportsLayers?: OccupancyLayer[]; // e.g., floor supports wall, furniture, machinery, door, storage
  floorIndex: number;                // 0 = ground, -1 = basement, +1 = 2nd story
}

export type TerrainSurfaceSampler = (x: number, y: number) => {
  surfaceZ: number;
  waterSurfaceZ: number | null;
  traversable: boolean;
};

/** Create an AABB anchored at bottom-center (x, y, zBottom) with arbitrary non-cubic dimensions. */
export function makeAabbFromBottomCenter(anchor: LocalCoordM, dims: DimensionsM): Aabb3D {
  if (dims.widthX <= 0 || dims.depthY <= 0 || dims.heightZ <= 0) {
    throw new Error("Spatial dimensions must be strictly positive");
  }
  const hx = dims.widthX / 2;
  const hy = dims.depthY / 2;
  return {
    minX: anchor.x - hx,
    maxX: anchor.x + hx,
    minY: anchor.y - hy,
    maxY: anchor.y + hy,
    minZ: anchor.z,
    maxZ: anchor.z + dims.heightZ,
  };
}

const EPS = 1e-6;

/** Strict open-interval 3D AABB intersection (touching faces do NOT collide, allowing walls on top of floors). */
export function aabbIntersects(a: Aabb3D, b: Aabb3D): boolean {
  return (
    a.minX < b.maxX - EPS &&
    a.maxX > b.minX + EPS &&
    a.minY < b.maxY - EPS &&
    a.maxY > b.minY + EPS &&
    a.minZ < b.maxZ - EPS &&
    a.maxZ > b.minZ + EPS
  );
}

/** Horizontal XY overlap check (used to verify structural support underneath an object). */
export function aabbOverlapsXY(a: Aabb3D, b: Aabb3D): boolean {
  return (
    a.minX < b.maxX - EPS &&
    a.maxX > b.minX + EPS &&
    a.minY < b.maxY - EPS &&
    a.maxY > b.minY + EPS
  );
}

export interface PlacementValidationResult {
  ok: boolean;
  reason?: string;
  blockingIds?: string[];
  supportedBy: "terrain" | "structure" | "none";
}

/** Lightweight 3D spatial occupancy index (renderer-independent). */
export class SpatialIndex3D {
  private objects = new Map<string, SpatialObject>();

  add(obj: SpatialObject): void {
    this.objects.set(obj.id, obj);
  }

  remove(id: string): boolean {
    return this.objects.delete(id);
  }

  get(id: string): SpatialObject | undefined {
    return this.objects.get(id);
  }

  all(): SpatialObject[] {
    return [...this.objects.values()];
  }

  /** Query all objects whose 3D volume intersects `query`, optionally filtering by solidity or layer. */
  queryOverlaps(query: Aabb3D, opts?: { solidOnly?: boolean; excludeId?: string; layers?: OccupancyLayer[] }): SpatialObject[] {
    const out: SpatialObject[] = [];
    for (const o of this.objects.values()) {
      if (opts?.excludeId && o.id === opts.excludeId) continue;
      if (opts?.solidOnly && !o.solid) continue;
      if (opts?.layers && !opts.layers.includes(o.layer)) continue;
      if (aabbIntersects(query, o.bounds)) out.push(o);
    }
    return out;
  }

  /** Query all objects visible in a 2D elevation slice [sliceZMin, sliceZMax). */
  queryElevationSlice(sliceZMin: number, sliceZMax: number): SpatialObject[] {
    const out: SpatialObject[] = [];
    for (const o of this.objects.values()) {
      if (o.bounds.maxZ > sliceZMin + EPS && o.bounds.minZ < sliceZMax - EPS) {
        out.push(o);
      }
    }
    return out;
  }

  /** Check whether an actor bounding box can stand at `bounds` considering terrain and solid 3D objects. */
  canActorOccupy(bounds: Aabb3D, terrain?: TerrainSurfaceSampler, actorId?: string): boolean {
    if (terrain) {
      const corners: [number, number][] = [
        [bounds.minX, bounds.minY],
        [bounds.maxX, bounds.minY],
        [bounds.minX, bounds.maxY],
        [bounds.maxX, bounds.maxY],
      ];
      for (const [cx, cy] of corners) {
        const sample = terrain(cx, cy);
        if (!sample.traversable && bounds.minZ <= (sample.waterSurfaceZ ?? sample.surfaceZ) + EPS) {
          return false;
        }
        if (bounds.minZ < sample.surfaceZ - 0.5) {
          return false; // Embedded inside solid terrain without excavation/basement clearance
        }
      }
    }
    const blockers = this.queryOverlaps(bounds, { solidOnly: true, excludeId: actorId });
    return blockers.length === 0;
  }

  /**
   * Validate non-cubic structure placement:
   * - Allows placing walls/furniture/doors/machinery directly on top of constructed floors (touching Z faces do not collide).
   * - Rejects intersecting solid volumes on the same vertical span.
   * - Checks structural support from terrain or an underlying supporting structure (e.g., floor/foundation).
   */
  validatePlacement(
    candidate: SpatialObject,
    opts?: { terrain?: TerrainSurfaceSampler; allowSubterranean?: boolean; requireSupport?: boolean }
  ): PlacementValidationResult {
    const blockers = this.queryOverlaps(candidate.bounds, { excludeId: candidate.id }).filter((o) => {
      // Non-solid pass-through utilities may coexist with different layers unless solid collision occurs
      if (candidate.layer === "electrical" || candidate.layer === "water_pipe") {
        return o.layer === candidate.layer;
      }
      return o.solid || o.layer === candidate.layer;
    });

    if (blockers.length > 0) {
      return {
        ok: false,
        reason: `Space occupied by ${blockers.map((b) => b.id).join(", ")}`,
        blockingIds: blockers.map((b) => b.id),
        supportedBy: "none",
      };
    }

    // Check structural support directly beneath candidate.bounds.minZ
    let supportedBy: "terrain" | "structure" | "none" = "none";

    for (const o of this.objects.values()) {
      if (o.id === candidate.id) continue;
      const restingOnTop = Math.abs(o.bounds.maxZ - candidate.bounds.minZ) <= 0.02;
      if (restingOnTop && aabbOverlapsXY(candidate.bounds, o.bounds)) {
        if (!o.supportsLayers || o.supportsLayers.includes(candidate.layer)) {
          supportedBy = "structure";
          break;
        }
      }
    }

    if (supportedBy === "none" && opts?.terrain) {
      const cx = (candidate.bounds.minX + candidate.bounds.maxX) / 2;
      const cy = (candidate.bounds.minY + candidate.bounds.maxY) / 2;
      const sample = opts.terrain(cx, cy);
      if (Math.abs(candidate.bounds.minZ - sample.surfaceZ) <= 0.05) {
        supportedBy = "terrain";
      } else if (candidate.bounds.minZ < sample.surfaceZ - 0.05 && !opts.allowSubterranean) {
        return {
          ok: false,
          reason: "Structure intersects unexcavated terrain",
          supportedBy: "none",
        };
      }
    }

    if (opts?.requireSupport && supportedBy === "none") {
      return {
        ok: false,
        reason: "No valid terrain or structural support beneath placement",
        supportedBy: "none",
      };
    }

    return { ok: true, supportedBy };
  }
}
