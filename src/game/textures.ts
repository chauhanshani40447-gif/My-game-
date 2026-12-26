import * as THREE from 'three';

/**
 * Procedural CanvasTexture library (zero external files, zero 404s).
 * All albedo/color textures explicitly use SRGBColorSpace and max anisotropy.
 */

export interface TextureSet {
  grassTop: THREE.CanvasTexture;
  sandTop: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  marbleTop: THREE.CanvasTexture;
  basaltTop: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeat = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createProceduralTextures(maxAniso: number): TextureSet {
  // 1. Stylized painterly grass top
  const [gc, gctx] = makeCanvas(256);
  gctx.fillStyle = '#5c9e47';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = hash2d(i, 1) * 256;
    const y = hash2d(i, 2) * 256;
    const r = 4 + hash2d(i, 3) * 14;
    gctx.fillStyle =
      i % 3 === 0
        ? 'rgba(124, 189, 82, 0.28)'
        : i % 3 === 1
          ? 'rgba(54, 108, 49, 0.28)'
          : 'rgba(166, 214, 106, 0.16)';
    gctx.beginPath();
    gctx.arc(x, y, r, 0, Math.PI * 2);
    gctx.fill();
  }
  // subtle flagstone rim dots & blades
  gctx.strokeStyle = 'rgba(220, 248, 170, 0.22)';
  gctx.lineWidth = 1.5;
  for (let i = 0; i < 120; i++) {
    const x = hash2d(i, 5) * 256;
    const y = hash2d(i, 6) * 256;
    gctx.beginPath();
    gctx.moveTo(x, y);
    gctx.lineTo(x + (hash2d(i, 7) - 0.5) * 8, y - 6);
    gctx.stroke();
  }
  const grassTop = finalizeTexture(gc, maxAniso, 2, true);

  // 2. Wind-rippled desert sand
  const [sc, sctx] = makeCanvas(256);
  sctx.fillStyle = '#e5ba73';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    sctx.strokeStyle = y % 16 === 0 ? 'rgba(255, 240, 200, 0.28)' : 'rgba(168, 108, 52, 0.22)';
    sctx.lineWidth = 3;
    sctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + y * 0.1) * 4;
      if (x === 0) sctx.moveTo(x, wy);
      else sctx.lineTo(x, wy);
    }
    sctx.stroke();
  }
  for (let i = 0; i < 360; i++) {
    const x = hash2d(i, 11) * 256;
    const y = hash2d(i, 12) * 256;
    sctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,220,0.22)' : 'rgba(155,95,40,0.2)';
    sctx.fillRect(x, y, 2, 2);
  }
  const sandTop = finalizeTexture(sc, maxAniso, 2, true);

  // 3. Carved masonry stone wall
  const [wc, wctx] = makeCanvas(256);
  wctx.fillStyle = '#8b8479';
  wctx.fillRect(0, 0, 256, 256);
  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 42;
    for (let c = -1; c < 4; c++) {
      const x = c * 85 + offset;
      const y = r * rowH;
      const shade = 148 + Math.floor((hash2d(r, c + 5) - 0.5) * 28);
      wctx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 8})`;
      wctx.fillRect(x + 3, y + 3, 79, rowH - 6);
      // bevel highlight top
      wctx.fillStyle = 'rgba(255, 252, 240, 0.22)';
      wctx.fillRect(x + 3, y + 3, 79, 5);
      // shadow bottom
      wctx.fillStyle = 'rgba(30, 25, 20, 0.25)';
      wctx.fillRect(x + 3, y + rowH - 8, 79, 5);
    }
  }
  const stoneWall = finalizeTexture(wc, maxAniso, 1, true);

  // 4. Polished veined marble tile
  const [mc, mctx] = makeCanvas(256);
  mctx.fillStyle = '#e7eff2';
  mctx.fillRect(0, 0, 256, 256);
  mctx.strokeStyle = 'rgba(120, 148, 165, 0.22)';
  mctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    mctx.beginPath();
    mctx.moveTo(hash2d(i, 21) * 256, 0);
    mctx.bezierCurveTo(
      hash2d(i, 22) * 256,
      85,
      hash2d(i, 23) * 256,
      170,
      hash2d(i, 24) * 256,
      256,
    );
    mctx.stroke();
  }
  mctx.strokeStyle = 'rgba(100, 124, 138, 0.32)';
  mctx.lineWidth = 3;
  mctx.strokeRect(2, 2, 124, 124);
  mctx.strokeRect(130, 2, 124, 124);
  mctx.strokeRect(2, 130, 124, 124);
  mctx.strokeRect(130, 130, 124, 124);
  const marbleTop = finalizeTexture(mc, maxAniso, 2, true);

  // 5. Runic basalt slab
  const [bc, bctx] = makeCanvas(256);
  bctx.fillStyle = '#2d3748';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 200; i++) {
    bctx.fillStyle = i % 2 === 0 ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.22)';
    bctx.fillRect(hash2d(i, 31) * 256, hash2d(i, 32) * 256, 12, 6);
  }
  bctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  bctx.lineWidth = 2;
  bctx.strokeRect(10, 10, 236, 236);
  bctx.beginPath();
  bctx.moveTo(128, 10);
  bctx.lineTo(128, 246);
  bctx.moveTo(10, 128);
  bctx.lineTo(246, 128);
  bctx.stroke();
  const basaltTop = finalizeTexture(bc, maxAniso, 2, true);

  // 6. Timber wood planks
  const [pc, pctx] = makeCanvas(256);
  pctx.fillStyle = '#8b5a2b';
  pctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    const y = r * (256 / 6);
    const v = Math.floor((hash2d(r, 41) - 0.5) * 24);
    pctx.fillStyle = `rgb(${139 + v}, ${90 + Math.floor(v * 0.7)}, ${43 + Math.floor(v * 0.4)})`;
    pctx.fillRect(0, y + 2, 256, 256 / 6 - 4);
    pctx.fillStyle = 'rgba(255, 224, 180, 0.12)';
    pctx.fillRect(0, y + 3, 256, 4);
    pctx.fillStyle = 'rgba(40, 20, 5, 0.32)';
    pctx.fillRect(0, y + 256 / 6 - 4, 256, 3);
  }
  const woodPlank = finalizeTexture(pc, maxAniso, 1, true);

  // 7. Radial soft contact shadow sprite
  const [shc, shctx] = makeCanvas(128);
  const sGrad = shctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  sGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shctx.fillStyle = sGrad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shc);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 8. Soft radial glow sprite for beacons & sparkles
  const [glc, glctx] = makeCanvas(128);
  const gGrad = glctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gGrad.addColorStop(0.35, 'rgba(255, 232, 160, 0.55)');
  gGrad.addColorStop(1, 'rgba(255, 200, 90, 0)');
  glctx.fillStyle = gGrad;
  glctx.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(glc);
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    grassTop,
    sandTop,
    stoneWall,
    marbleTop,
    basaltTop,
    woodPlank,
    contactShadow,
    glowSprite,
    dispose: () => {
      grassTop.dispose();
      sandTop.dispose();
      stoneWall.dispose();
      marbleTop.dispose();
      basaltTop.dispose();
      woodPlank.dispose();
      contactShadow.dispose();
      glowSprite.dispose();
    },
  };
}
