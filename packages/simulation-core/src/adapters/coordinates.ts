// Approved M1 Canonical Coordinate System & Renderer Adapters (pure math, zero engine/DOM imports).
// Canonical Simulation Space:
//   - Right-handed metric Z-up: East = +X, North = +Y, Elevation = +Z (meters; supports fractional & negative Z)
//   - Clockwise positive yaw: North = 0°, East = 90°, South = 180°, West = 270°
//   - 1 horizontal terrain tile = 1.0 m × 1.0 m; CHUNK = 16 tiles (32×32 PoC = 2×2 chunks)
//   - Preserves historical Dimensius Y-down data & sprite facings strictly through adapter conversion functions.

export interface LocalCoordM {
  x: number; // East (+) / West (-) in meters
  y: number; // North (+) / South (-) in meters
  z: number; // Elevation Up (+) / Underground or Submerged (-) in meters
}

export interface CanonicalCoordMm {
  planetId: "terra";
  regionId: string;
  xMm: number; // Integer millimeters East
  yMm: number; // Integer millimeters North
  zMm: number; // Integer millimeters Elevation (negative allowed)
}

export interface ThreeVec3 {
  x: number; // East (+X)
  y: number; // Up (+Y)
  z: number; // South (+Z) — North is -Z
}

export interface Phaser2DPoint {
  wx: number; // Right (+East) in pixels
  wy: number; // Down (+South) in pixels — North is -Y
  zM: number; // Elevation in meters (for Z-slice filtering)
}

export interface UnrealVec3Cm {
  x: number; // East (+X) in cm
  y: number; // South (+Y) in cm (Left-Handed Z-up)
  z: number; // Up (+Z) in cm
}

export interface Wgs84Coord {
  latDeg: number;
  lonDeg: number;
  elevationM: number;
}

export interface RegionalOrigin {
  planetId: "terra";
  regionId: string;
  originLatDeg: number;
  originLonDeg: number;
  originElevationM: number;
}

/** Provisional Newport, North Carolina / Newport River prototype origin (WGS84). */
export const NEWPORT_NC_ORIGIN: RegionalOrigin = {
  planetId: "terra",
  regionId: "us-nc-newport-river",
  originLatDeg: 34.7868,
  originLonDeg: -76.8594,
  originElevationM: 0,
};

export const ZERO_COORD: LocalCoordM = { x: 0, y: 0, z: 0 };

/** Dimensius M1 sprite facing enum: 0=South, 1=North, 2=West, 3=East (verified in Dimensius scene.ts). */
export type DimensiusFacing = 0 | 1 | 2 | 3;

// ---- Millimeter quantization (exact integer serialization for fractional coordinates) ----------

export function metersToCanonicalMm(c: LocalCoordM, regionId = NEWPORT_NC_ORIGIN.regionId): CanonicalCoordMm {
  return {
    planetId: "terra",
    regionId,
    xMm: Math.round(c.x * 1000),
    yMm: Math.round(c.y * 1000),
    zMm: Math.round(c.z * 1000),
  };
}

export function canonicalMmToMeters(c: CanonicalCoordMm): LocalCoordM {
  return {
    x: c.xMm / 1000,
    y: c.yMm / 1000,
    z: c.zMm / 1000,
  };
}

// ---- Clockwise positive yaw helpers (0°=North, 90°=East, 180°=South, 270°=West) ----------------

export function normalizeYawDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m === 0 ? 0 : m;
}

/** Unit horizontal direction vector (dx East, dy North) for clockwise positive yaw in degrees. */
export function yawDegToForwardXY(yawDeg: number): { dx: number; dy: number } {
  const rad = (normalizeYawDeg(yawDeg) * Math.PI) / 180;
  return { dx: Math.sin(rad), dy: Math.cos(rad) };
}

/** Clockwise positive yaw [0, 360) from horizontal vector (dx East, dy North). */
export function forwardXYToYawDeg(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 0;
  return normalizeYawDeg((Math.atan2(dx, dy) * 180) / Math.PI);
}

/** Convert canonical clockwise yaw (0°=N, 90°=E, 180°=S, 270°=W) to Dimensius 4-dir sprite facing. */
export function yawDegToDimensiusFacing(yawDeg: number): DimensiusFacing {
  const y = normalizeYawDeg(yawDeg);
  if (y >= 45 && y < 135) return 3;  // East
  if (y >= 135 && y < 225) return 0; // South
  if (y >= 225 && y < 315) return 2; // West
  return 1;                          // North
}

/** Convert Dimensius M1 sprite facing (0=S, 1=N, 2=W, 3=E) to canonical clockwise yaw degrees. */
export function dimensiusFacingToYawDeg(facing: DimensiusFacing): number {
  switch (facing) {
    case 1: return 0;   // North
    case 3: return 90;  // East
    case 0: return 180; // South
    case 2: return 270; // West
  }
}

// ---- Three.js Adapter (Right-Handed Y-Up; det = +1 proper rotation, preserves winding) ---------

export function simToThree(c: LocalCoordM, floatingOrigin: LocalCoordM = ZERO_COORD): ThreeVec3 {
  return {
    x: c.x - floatingOrigin.x,
    y: c.z - floatingOrigin.z,
    z: -(c.y - floatingOrigin.y),
  };
}

export function threeToSim(v: ThreeVec3, floatingOrigin: LocalCoordM = ZERO_COORD): LocalCoordM {
  return {
    x: v.x + floatingOrigin.x,
    y: -v.z + floatingOrigin.y,
    z: v.y + floatingOrigin.z,
  };
}

/** Three.js rotation.y (radians CCW around +Y) where rotY = 0 faces North (-Z_three). */
export function yawDegToThreeRotYRad(yawDeg: number): number {
  return -(normalizeYawDeg(yawDeg) * Math.PI) / 180;
}

export function threeRotYRadToYawDeg(rotYRad: number): number {
  return normalizeYawDeg((-rotYRad * 180) / Math.PI);
}

// ---- Dimensius Phaser 2D Adapter (Screen Y-Down, TS = 16 px/m default) -------------------------

export function simToPhaser2D(c: LocalCoordM, tilePx = 16): Phaser2DPoint {
  return {
    wx: c.x * tilePx,
    wy: -c.y * tilePx, // Canonical +Y (North) maps to Phaser -Y (Up on screen)
    zM: c.z,
  };
}

export function phaser2DToSim(wx: number, wy: number, activeZM = 0, tilePx = 16): LocalCoordM {
  return {
    x: wx / tilePx,
    y: -wy / tilePx,
    z: activeZM,
  };
}

/** Convert legacy Dimensius Y-down tile coordinate (tx, ty_dim) to canonical Y-North tile (tx, ty_can). */
export function dimensiusLegacyTileToCanonical(tx: number, tyDim: number): { tx: number; ty: number } {
  return { tx, ty: -tyDim - 1 };
}

export function canonicalTileToDimensiusLegacy(tx: number, tyCan: number): { tx: number; tyDim: number } {
  return { tx, tyDim: -tyCan - 1 };
}

// ---- Future Engine Adapter: Unreal Engine 5 (Left-Handed Z-Up, Centimeters) --------------------

export function simToUnrealCm(c: LocalCoordM, origin: LocalCoordM = ZERO_COORD): UnrealVec3Cm {
  return {
    x: (c.x - origin.x) * 100,
    y: -(c.y - origin.y) * 100,
    z: (c.z - origin.z) * 100,
  };
}

export function unrealCmToSim(v: UnrealVec3Cm, origin: LocalCoordM = ZERO_COORD): LocalCoordM {
  return {
    x: v.x / 100 + origin.x,
    y: -v.y / 100 + origin.y,
    z: v.z / 100 + origin.z,
  };
}

// ---- WGS84 Geodetic <-> Local Regional ENU Tangent-Plane Projection ----------------------------
// Uses WGS84 ellipsoid local radii of curvature (sub-millimeter accuracy across regional frames).

const WGS84_A = 6378137.0;              // Semi-major axis (m)
const WGS84_F = 1 / 298.257223563;      // Flattening
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

function localRadiiM(latRad: number): { mRad: number; nRad: number } {
  const sinLat = Math.sin(latRad);
  const denom = 1 - WGS84_E2 * sinLat * sinLat;
  const sqrtDenom = Math.sqrt(denom);
  const nRad = WGS84_A / sqrtDenom;
  const mRad = (WGS84_A * (1 - WGS84_E2)) / (denom * sqrtDenom);
  return { mRad, nRad };
}

export function wgs84ToLocalEnu(geo: Wgs84Coord, origin: RegionalOrigin = NEWPORT_NC_ORIGIN): LocalCoordM {
  const lat0 = (origin.originLatDeg * Math.PI) / 180;
  const dLat = ((geo.latDeg - origin.originLatDeg) * Math.PI) / 180;
  const dLon = ((geo.lonDeg - origin.originLonDeg) * Math.PI) / 180;
  const { mRad, nRad } = localRadiiM(lat0);
  return {
    x: dLon * nRad * Math.cos(lat0),
    y: dLat * mRad,
    z: geo.elevationM - origin.originElevationM,
  };
}

export function localEnuToWgs84(local: LocalCoordM, origin: RegionalOrigin = NEWPORT_NC_ORIGIN): Wgs84Coord {
  const lat0 = (origin.originLatDeg * Math.PI) / 180;
  const { mRad, nRad } = localRadiiM(lat0);
  const dLatRad = local.y / mRad;
  const dLonRad = local.x / (nRad * Math.cos(lat0));
  return {
    latDeg: origin.originLatDeg + (dLatRad * 180) / Math.PI,
    lonDeg: origin.originLonDeg + (dLonRad * 180) / Math.PI,
    elevationM: origin.originElevationM + local.z,
  };
}
