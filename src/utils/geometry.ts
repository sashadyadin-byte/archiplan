import {
  DetectedRoom,
  FloorMaterialType,
  Point2D,
  RoomMeta,
  Wall,
} from '../types/planner';
import { FLOOR_MATERIALS } from '../data/catalog';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36).slice(-4)}`;
}

export function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function snapValue(v: number, step = 0.1): number {
  return Math.round(v / step) * step;
}

export function snapPoint(p: Point2D, step = 0.1): Point2D {
  return {
    x: Number(snapValue(p.x, step).toFixed(3)),
    y: Number(snapValue(p.y, step).toFixed(3)),
  };
}

/**
 * Closest point on segment AB to point P, returning projection parameter t in [0, 1] and distance.
 */
export function projectPointOnSegment(
  p: Point2D,
  a: Point2D,
  b: Point2D
): { point: Point2D; t: number; distance: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    return { point: { ...a }, t: 0, distance: dist(p, a) };
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return { point: proj, t, distance: dist(p, proj) };
}

export function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonSignedArea(poly: Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return 0.5 * sum;
}

export function polygonCentroid(poly: Point2D[]): Point2D {
  let area6 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = a.x * b.y - b.x * a.y;
    area6 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(area6) < 1e-7) {
    const sx = poly.reduce((acc, p) => acc + p.x, 0) / poly.length;
    const sy = poly.reduce((acc, p) => acc + p.y, 0) / poly.length;
    return { x: sx, y: sy };
  }
  return {
    x: cx / (3 * area6),
    y: cy / (3 * area6),
  };
}

export function pointInRotatedRect(
  p: Point2D,
  cx: number,
  cy: number,
  width: number,
  depth: number,
  rotationDeg: number
): boolean {
  const rad = (-rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - cx;
  const dy = p.y - cy;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  return Math.abs(lx) <= width / 2 && Math.abs(ly) <= depth / 2;
}

/**
 * Segment-segment intersection parameter in (0, 1) for both segments (strictly interior or endpoint).
 */
function segmentIntersection(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D
): { t: number; u: number; point: Point2D } | null {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-7) return null;
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= -1e-4 && t <= 1 + 1e-4 && u >= -1e-4 && u <= 1 + 1e-4) {
    return {
      t: clamp(t, 0, 1),
      u: clamp(u, 0, 1),
      point: { x: a.x + t * rX, y: a.y + t * rY },
    };
  }
  return null;
}

/**
 * Extracts all bounded closed room polygons from arbitrary 2D walls using
 * planar graph splitting (T-junctions + crossings) and half-edge face traversal.
 */
export function detectRooms(
  walls: Wall[],
  roomsMeta: RoomMeta[]
): DetectedRoom[] {
  if (walls.length < 3) return [];

  const MERGE_TOL = 0.03; // 3 cm vertex merge tolerance
  const vertices: Point2D[] = [];

  const getOrAddVertex = (p: Point2D): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (dist(vertices[i], p) < MERGE_TOL) {
        return i;
      }
    }
    vertices.push({ x: p.x, y: p.y });
    return vertices.length - 1;
  };

  // Register all wall endpoints first so T-junctions snap accurately
  for (const w of walls) {
    if (dist(w.start, w.end) < 0.05) continue;
    getOrAddVertex(w.start);
    getOrAddVertex(w.end);
  }

  // Compute split points on each wall from intersections and nearby vertices (T-junctions)
  const splitParams: number[][] = walls.map(() => [0, 1]);

  for (let i = 0; i < walls.length; i++) {
    const wi = walls[i];
    if (dist(wi.start, wi.end) < 0.05) continue;

    // Intersections with other walls
    for (let j = i + 1; j < walls.length; j++) {
      const wj = walls[j];
      if (dist(wj.start, wj.end) < 0.05) continue;
      const hit = segmentIntersection(wi.start, wi.end, wj.start, wj.end);
      if (hit) {
        getOrAddVertex(hit.point);
        if (hit.t > 0.01 && hit.t < 0.99) splitParams[i].push(hit.t);
        if (hit.u > 0.01 && hit.u < 0.99) splitParams[j].push(hit.u);
      }
    }

    // T-junctions: check all existing vertices against wall i
    for (let v = 0; v < vertices.length; v++) {
      const proj = projectPointOnSegment(vertices[v], wi.start, wi.end);
      if (proj.distance < MERGE_TOL && proj.t > 0.01 && proj.t < 0.99) {
        splitParams[i].push(proj.t);
      }
    }
  }

  // Build undirected edge set
  const edgeMap = new Map<string, [number, number]>();
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (dist(w.start, w.end) < 0.05) continue;
    const params = Array.from(
      new Set(splitParams[i].map((t) => Math.round(t * 1000) / 1000))
    ).sort((a, b) => a - b);

    for (let k = 0; k < params.length - 1; k++) {
      const t0 = params[k];
      const t1 = params[k + 1];
      if (t1 - t0 < 1e-3) continue;
      const p0 = {
        x: w.start.x + (w.end.x - w.start.x) * t0,
        y: w.start.y + (w.end.y - w.start.y) * t0,
      };
      const p1 = {
        x: w.start.x + (w.end.x - w.start.x) * t1,
        y: w.start.y + (w.end.y - w.start.y) * t1,
      };
      const u = getOrAddVertex(p0);
      const v = getOrAddVertex(p1);
      if (u === v) continue;
      const key = u < v ? `${u}-${v}` : `${v}-${u}`;
      if (!edgeMap.has(key)) {
        edgeMap.set(key, u < v ? [u, v] : [v, u]);
      }
    }
  }

  // Iteratively prune degree <= 1 vertices (dangling walls)
  const adj = new Map<number, Set<number>>();
  const addAdj = (u: number, v: number) => {
    if (!adj.has(u)) adj.set(u, new Set());
    adj.get(u)!.add(v);
  };
  for (const [u, v] of edgeMap.values()) {
    addAdj(u, v);
    addAdj(v, u);
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const [u, neighbors] of Array.from(adj.entries())) {
      if (neighbors.size <= 1) {
        for (const v of neighbors) {
          adj.get(v)?.delete(u);
        }
        adj.delete(u);
        changed = true;
      }
    }
  }

  // Sort neighbors at each vertex by outgoing angle
  const sortedNeighbors = new Map<number, number[]>();
  for (const [u, neighbors] of adj.entries()) {
    const list = Array.from(neighbors).sort((a, b) => {
      const angA = Math.atan2(
        vertices[a].y - vertices[u].y,
        vertices[a].x - vertices[u].x
      );
      const angB = Math.atan2(
        vertices[b].y - vertices[u].y,
        vertices[b].x - vertices[u].x
      );
      return angA - angB;
    });
    sortedNeighbors.set(u, list);
  }

  // Half-edge traversal
  const visitedHalfEdges = new Set<string>();
  const rawFaces: { polygon: Point2D[]; area: number; centroid: Point2D }[] = [];

  for (const [u, list] of sortedNeighbors.entries()) {
    for (const v of list) {
      const startKey = `${u}->${v}`;
      if (visitedHalfEdges.has(startKey)) continue;

      const cycle: number[] = [];
      let currU = u;
      let currV = v;
      let safety = 0;

      while (safety < 500) {
        safety++;
        const heKey = `${currU}->${currV}`;
        if (visitedHalfEdges.has(heKey)) break;
        visitedHalfEdges.add(heKey);
        cycle.push(currU);

        const neighborsAtV = sortedNeighbors.get(currV);
        if (!neighborsAtV || neighborsAtV.length === 0) break;

        const revIdx = neighborsAtV.indexOf(currU);
        if (revIdx === -1) break;
        const nextIdx = (revIdx - 1 + neighborsAtV.length) % neighborsAtV.length;
        const nextW = neighborsAtV[nextIdx];

        currU = currV;
        currV = nextW;

        if (currU === u && currV === v) {
          break;
        }
      }

      if (cycle.length >= 3 && currU === u && currV === v) {
        const poly = cycle.map((idx) => vertices[idx]);
        const sArea = polygonSignedArea(poly);
        // Positive signed area represents bounded interior faces in our half-edge orientation
        if (sArea > 0.25) {
          rawFaces.push({
            polygon: poly,
            area: sArea,
            centroid: polygonCentroid(poly),
          });
        }
      }
    }
  }

  // Deduplicate identical faces (if any) and sort by centroid deterministically
  rawFaces.sort((a, b) =>
    Math.abs(a.centroid.y - b.centroid.y) > 0.2
      ? a.centroid.y - b.centroid.y
      : a.centroid.x - b.centroid.x
  );

  // Match each detected face to existing roomsMeta
  const usedMetaIds = new Set<string>();
  const defaultFloorTypes: FloorMaterialType[] = [
    'laminate_light',
    'parquet_oak',
    'tile_light',
    'carpet_beige',
  ];

  const detected: DetectedRoom[] = rawFaces.map((face, idx) => {
    let bestMeta: RoomMeta | null = null;
    let bestScore = Infinity;

    for (const meta of roomsMeta) {
      if (usedMetaIds.has(meta.id)) continue;
      const d = dist(face.centroid, meta.centroid);
      const inside = pointInPolygon(meta.centroid, face.polygon);
      const score = inside ? d : d + 100;
      if (score < bestScore && (inside || d < 1.2)) {
        bestScore = score;
        bestMeta = meta;
      }
    }

    if (bestMeta) {
      usedMetaIds.add(bestMeta.id);
      return {
        id: bestMeta.id,
        name: bestMeta.name,
        polygon: face.polygon,
        area: face.area,
        centroid: face.centroid,
        floorMaterial: bestMeta.floorMaterial,
        floorColor: bestMeta.floorColor,
        floorMaterialId: bestMeta.floorMaterialId,
        wallMaterial: bestMeta.wallMaterial,
        wallColor: bestMeta.wallColor,
        wallMaterialId: bestMeta.wallMaterialId,
      };
    }

    const fallbackMat = defaultFloorTypes[idx % defaultFloorTypes.length];
    return {
      id: `room_auto_${idx + 1}`,
      name: `Комната ${idx + 1}`,
      polygon: face.polygon,
      area: face.area,
      centroid: face.centroid,
      floorMaterial: fallbackMat,
      floorColor: FLOOR_MATERIALS[fallbackMat].defaultColor,
    };
  });

  return detected;
}

export function findWallsForRoom(room: DetectedRoom, walls: Wall[]): Wall[] {
  const poly = room.polygon;
  if (poly.length < 3) return [];
  const matched: Wall[] = [];
  for (const w of walls) {
    const mid = { x: (w.start.x + w.end.x) / 2, y: (w.start.y + w.end.y) / 2 };
    let isBoundary = false;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (projectPointOnSegment(mid, a, b).distance < 0.08) {
        isBoundary = true;
        break;
      }
      // Also check if an edge midpoint lies on the wall segment (in case a single long wall spans multiple rooms)
      const edgeMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (projectPointOnSegment(edgeMid, w.start, w.end).distance < 0.08) {
        isBoundary = true;
        break;
      }
    }
    if (isBoundary) matched.push(w);
  }
  return matched;
}

export function formatLength(meters: number, unit: 'm' | 'cm' = 'm'): string {
  if (unit === 'cm') {
    return `${Math.round(meters * 100)} см`;
  }
  return `${meters.toFixed(2)} м`;
}
