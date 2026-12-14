import { FloorPlan } from '../types/planner';

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64url: string): Uint8Array {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressDeflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    await writer.write(copy);
    await writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function decompressDeflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    await writer.write(copy);
    await writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

function validateFloorPlan(obj: unknown): FloorPlan | null {
  if (!obj || typeof obj !== 'object') return null;
  const p = obj as Partial<FloorPlan>;
  if (!Array.isArray(p.walls) || !Array.isArray(p.furniture)) return null;
  return {
    projectName: typeof p.projectName === 'string' ? p.projectName : 'План по ссылке',
    defaultWallHeight: typeof p.defaultWallHeight === 'number' ? p.defaultWallHeight : 2.7,
    defaultWallThickness:
      typeof p.defaultWallThickness === 'number' ? p.defaultWallThickness : 0.16,
    walls: p.walls,
    openings: Array.isArray(p.openings) ? p.openings : [],
    furniture: p.furniture,
    roomsMeta: Array.isArray(p.roomsMeta) ? p.roomsMeta : [],
  };
}

export async function encodePlanToHash(plan: FloorPlan): Promise<string> {
  const json = JSON.stringify(plan);
  const bytes = new TextEncoder().encode(json);
  const compressed = await compressDeflateRaw(bytes);
  if (compressed && compressed.length < bytes.length) {
    return `#p=${uint8ToBase64Url(compressed)}`;
  }
  return `#plan=${uint8ToBase64Url(bytes)}`;
}

export async function decodePlanFromHash(hash: string): Promise<FloorPlan | null> {
  if (!hash) return null;
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(clean);

  const compressedToken = params.get('p');
  if (compressedToken) {
    try {
      const bytes = base64UrlToUint8(compressedToken);
      const out = await decompressDeflateRaw(bytes);
      if (out) {
        const json = new TextDecoder().decode(out);
        return validateFloorPlan(JSON.parse(json));
      }
    } catch {
      return null;
    }
  }

  const rawToken = params.get('plan');
  if (rawToken) {
    try {
      const bytes = base64UrlToUint8(rawToken);
      const json = new TextDecoder().decode(bytes);
      return validateFloorPlan(JSON.parse(json));
    } catch {
      return null;
    }
  }

  return null;
}

export function buildShareUrl(hash: string): string {
  if (typeof window === 'undefined') return hash;
  if (window.location.protocol === 'file:') {
    return `${window.location.href.split('#')[0]}${hash}`;
  }
  return `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
}
