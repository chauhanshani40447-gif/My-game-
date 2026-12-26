import * as THREE from 'three';
import type { ArmorDef, BiomePalette, EnemyKind } from './types';
import type { TextureSet } from './textures';

export interface HeroRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cape: THREE.Mesh;
  swordSlash: THREE.Mesh;
  auraRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  applyArmor: (armor: ArmorDef) => void;
  setFlash: (amount: number) => void;
  materials: {
    primary: THREE.MeshStandardMaterial;
    secondary: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    cape: THREE.MeshStandardMaterial;
    blade: THREE.MeshStandardMaterial;
    slash: THREE.MeshBasicMaterial;
    aura: THREE.MeshBasicMaterial;
  };
}

export function createHeroModel(armor: ArmorDef, textures: TextureSet): HeroRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const primary = new THREE.MeshStandardMaterial({
    color: armor.primary,
    roughness: 0.34,
    metalness: 0.55,
  });
  const secondary = new THREE.MeshStandardMaterial({
    color: armor.secondary,
    roughness: 0.72,
    metalness: 0.25,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: armor.trim,
    roughness: 0.22,
    metalness: 0.88,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: armor.cape,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: armor.bladeGlow,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.8,
  });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: armor.bladeGlow,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.92,
  });

  // Legs (pivot at hip y = 0.72, bottom of boot at y = 0)
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.72, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.24), secondary);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.28, 0.3), primary);
    shin.position.set(0, -0.54, 0.02);
    shin.castShadow = true;
    leg.add(shin);

    const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.08, 0.33), trim);
    bootTrim.position.set(0, -0.68, 0.03);
    leg.add(bootTrim);

    return leg;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  bodyPivot.add(leftLeg, rightLeg);

  // Waist belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.44), secondary);
  belt.position.y = 0.78;
  belt.castShadow = true;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.47), trim);
  buckle.position.y = 0.78;
  bodyPivot.add(buckle);

  // Torso chestplate (tapered heroic V silhouette)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.72, 8), primary);
  torso.position.y = 1.18;
  torso.scale.set(1.1, 1, 0.76);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  const chestCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), trim);
  chestCrest.position.set(0, 1.24, 0.28);
  chestCrest.scale.set(1, 1.35, 0.45);
  bodyPivot.add(chestCrest);

  // Layered Pauldrons (shoulders)
  const pauldronGeo = new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trim);
  leftPauldron.position.set(-0.48, 1.44, 0);
  leftPauldron.rotation.z = 0.45;
  leftPauldron.castShadow = true;
  const rightPauldron = new THREE.Mesh(pauldronGeo, trim);
  rightPauldron.position.set(0.48, 1.44, 0);
  rightPauldron.rotation.z = -0.45;
  rightPauldron.castShadow = true;
  bodyPivot.add(leftPauldron, rightPauldron);

  // Helmet & Visor
  const helmGroup = new THREE.Group();
  helmGroup.position.set(0, 1.78, 0);
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.48, 8), primary);
  helm.castShadow = true;
  helmGroup.add(helm);

  const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), primary);
  helmDome.position.y = 0.2;
  helmDome.scale.set(1, 0.78, 1);
  helmDome.castShadow = true;
  helmGroup.add(helmDome);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.18), visorMat);
  visor.position.set(0, 0.04, 0.23);
  helmGroup.add(visor);

  // Regal Sun Crest plume on helmet
  const crestFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.48), trim);
  crestFin.position.set(0, 0.36, -0.04);
  crestFin.rotation.x = -0.18;
  crestFin.castShadow = true;
  helmGroup.add(crestFin);

  const cheekRim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.032, 6, 12), trim);
  cheekRim.rotation.x = Math.PI / 2;
  cheekRim.position.y = -0.2;
  helmGroup.add(cheekRim);

  bodyPivot.add(helmGroup);

  // Flowing articulated cape (pivot at shoulder back)
  const capeGeo = new THREE.PlaneGeometry(0.72, 1.15, 2, 4);
  capeGeo.translate(0, -0.57, 0);
  // Slight tapered hem
  const posAttr = capeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < -0.5) {
      posAttr.setX(i, posAttr.getX(i) * 1.25);
    }
  }
  capeGeo.computeVertexNormals();
  const cape = new THREE.Mesh(capeGeo, capeMat);
  cape.position.set(0, 1.48, -0.26);
  cape.rotation.x = 0.24;
  cape.castShadow = true;
  bodyPivot.add(cape);

  // Left arm + buckler shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.5, 1.42, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.2), secondary);
  lUpper.position.y = -0.28;
  lUpper.castShadow = true;
  leftArm.add(lUpper);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.08, 6), primary);
  shield.rotation.z = Math.PI / 2;
  shield.position.set(-0.14, -0.4, 0.08);
  shield.castShadow = true;
  leftArm.add(shield);
  const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.04, 6, 6), trim);
  shieldRim.rotation.y = Math.PI / 2;
  shieldRim.position.set(-0.18, -0.4, 0.08);
  leftArm.add(shieldRim);
  bodyPivot.add(leftArm);

  // Right arm + Sunblade sword
  const rightArm = new THREE.Group();
  rightArm.position.set(0.5, 1.42, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 0.2), secondary);
  rUpper.position.y = -0.28;
  rUpper.castShadow = true;
  rightArm.add(rUpper);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.06, -0.52, 0.1);
  swordGroup.rotation.x = Math.PI * 0.42;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 6), secondary);
  swordGroup.add(hilt);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.1), trim);
  guard.position.y = 0.14;
  swordGroup.add(guard);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.045), bladeMat);
  blade.position.y = 0.72;
  blade.castShadow = true;
  swordGroup.add(blade);
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 4), bladeMat);
  bladeTip.position.y = 1.42;
  bladeTip.rotation.y = Math.PI / 4;
  swordGroup.add(bladeTip);
  rightArm.add(swordGroup);
  bodyPivot.add(rightArm);

  // Curved Sword Slash Arc VFX (hidden except during strike)
  const slashGeo = new THREE.RingGeometry(1.15, 2.55, 24, 1, -Math.PI * 0.6, Math.PI * 1.2);
  const slashMat = new THREE.MeshBasicMaterial({
    color: armor.bladeGlow,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const swordSlash = new THREE.Mesh(slashGeo, slashMat);
  swordSlash.rotation.x = -Math.PI / 2;
  swordSlash.rotation.z = Math.PI / 2;
  swordSlash.position.set(0, 1.1, 0.4);
  swordSlash.visible = false;
  root.add(swordSlash);

  // Dash speed aura ring
  const auraMat = new THREE.MeshBasicMaterial({
    color: armor.bladeGlow,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.15, 24), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.12;
  auraRing.visible = false;
  root.add(auraRing);

  // Soft grounded contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  const applyArmor = (a: ArmorDef) => {
    primary.color.setHex(a.primary);
    secondary.color.setHex(a.secondary);
    trim.color.setHex(a.trim);
    capeMat.color.setHex(a.cape);
    bladeMat.emissive.setHex(a.bladeGlow);
    visorMat.emissive.setHex(a.bladeGlow);
    slashMat.color.setHex(a.bladeGlow);
    auraMat.color.setHex(a.bladeGlow);
  };

  const setFlash = (amount: number) => {
    const e = amount > 0.01 ? 0xffffff : 0x000000;
    primary.emissive.setHex(e);
    primary.emissiveIntensity = amount * 0.75;
    secondary.emissive.setHex(e);
    secondary.emissiveIntensity = amount * 0.5;
  };

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cape,
    swordSlash,
    auraRing,
    contactShadow,
    applyArmor,
    setFlash,
    materials: {
      primary,
      secondary,
      trim,
      cape: capeMat,
      blade: bladeMat,
      slash: slashMat,
      aura: auraMat,
    },
  };
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  accentParts: THREE.Object3D[];
  telegraphRing: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
}

export function createEnemyModel(kind: EnemyKind, textures: TextureSet): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const accentParts: THREE.Object3D[] = [];

  const isBoss = kind === 'warden';
  const isGolem = kind === 'golem' || isBoss;

  const bodyMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'beetle'
        ? 0x334155
        : kind === 'wisp'
          ? 0x3b2f63
          : kind === 'golem'
            ? 0x57534e
            : 0x1f2937,
    roughness: kind === 'beetle' ? 0.38 : 0.72,
    metalness: kind === 'beetle' ? 0.58 : 0.2,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xf97316 : kind === 'wisp' ? 0x38bdf8 : 0xd97706,
    roughness: 0.28,
    metalness: 0.85,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: isBoss ? 0xfef08a : 0xffedd5,
    emissive: kind === 'wisp' ? 0x38bdf8 : isBoss ? 0xef4444 : 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.3,
  });

  if (kind === 'beetle') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), bodyMat);
    shell.position.y = 0.22;
    shell.scale.set(1.05, 0.85, 1.25);
    shell.castShadow = true;
    body.add(shell);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.35), trimMat);
    ridge.position.y = 0.72;
    body.add(ridge);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), trimMat);
    horn.rotation.x = Math.PI * 0.34;
    horn.position.set(0, 0.5, 0.92);
    body.add(horn);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.18), eyeMat);
    visor.position.set(0, 0.36, 0.78);
    body.add(visor);

    for (let i = -1; i <= 1; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.11), trimMat);
        leg.position.set(side * 0.65, 0.16, i * 0.38);
        leg.rotation.z = side * -0.45;
        body.add(leg);
        accentParts.push(leg);
      }
    }
  } else if (kind === 'wisp') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), eyeMat);
    core.position.y = 0;
    core.castShadow = true;
    body.add(core);

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.075, 8, 20), trimMat);
    ring1.rotation.x = Math.PI * 0.38;
    body.add(ring1);
    accentParts.push(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 8, 16), bodyMat);
    ring2.rotation.y = Math.PI * 0.5;
    body.add(ring2);
    accentParts.push(ring2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glowSprite,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    halo.scale.set(2.2, 2.2, 1);
    body.add(halo);
  } else if (isGolem) {
    const scale = isBoss ? 1.55 : 1.0;
    body.scale.setScalar(scale);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 0.7, 7), bodyMat);
    base.position.y = 0.35;
    base.castShadow = true;
    body.add(base);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 1.05), bodyMat);
    torso.position.y = 1.45;
    torso.castShadow = true;
    body.add(torso);

    const runePlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), eyeMat);
    runePlate.position.set(0, 1.45, 0.56);
    body.add(runePlate);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.62, 0.78), bodyMat);
    head.position.y = 2.4;
    head.castShadow = true;
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.14), eyeMat);
    visor.position.set(0, 2.42, 0.42);
    body.add(visor);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, isBoss ? 0.85 : 0.48, 5), trimMat);
      horn.position.set(side * 0.42, 2.86, 0);
      horn.rotation.z = side * -0.28;
      body.add(horn);

      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.66), trimMat);
      fist.position.set(side * 1.24, 1.2, 0.25);
      fist.castShadow = true;
      body.add(fist);
      accentParts.push(fist);
    }
  }

  // Telegraph attack ring on ground (hidden when idle)
  const teleRadius = isBoss ? 5.2 : kind === 'golem' ? 3.2 : 1.7;
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(teleRadius * 0.68, teleRadius, 28),
    new THREE.MeshBasicMaterial({
      color: isBoss ? 0xef4444 : 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.08;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  // Ground contact shadow
  const shadowSize = isBoss ? 4.4 : kind === 'golem' ? 2.8 : 1.85;
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: kind === 'wisp' ? 0.35 : 0.55,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = kind === 'wisp' ? -1.6 : 0.04;
  root.add(contactShadow);

  // Floating mini HP bar (shown when injured for non-boss)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = isBoss ? 5.1 : kind === 'golem' ? 3.3 : 1.5;
  hpBarGroup.visible = false;
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
  );
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bg, hpBarFill);
  root.add(hpBarGroup);

  return {
    root,
    body,
    accentParts,
    telegraphRing,
    bodyMat,
    eyeMat,
    contactShadow,
    hpBarFill,
    hpBarGroup,
  };
}

export function createSunstoneMesh(textures: TextureSet): THREE.Group {
  const g = new THREE.Group();

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.2,
    metalness: 0.9,
  });

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), crystalMat);
  crystal.scale.set(0.82, 1.38, 0.82);
  crystal.castShadow = true;
  g.add(crystal);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 24), ringMat);
  ring1.rotation.x = Math.PI * 0.35;
  ring1.name = 'ring1';
  g.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 8, 20), ringMat);
  ring2.rotation.y = Math.PI * 0.45;
  ring2.name = 'ring2';
  g.add(ring2);

  // Subtle vertical beacon beam so players can spot uncollected Sunstones clearly
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.65, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 10.5;
  g.add(beam);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  halo.scale.set(2.4, 2.4, 1);
  g.add(halo);

  return g;
}

export function createCoinMesh(): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
    roughness: 0.18,
    metalness: 0.92,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14), mat);
  coin.rotation.z = Math.PI / 2;
  coin.castShadow = true;
  return coin;
}

export function createHeartMesh(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.35);
  shape.bezierCurveTo(0.45, -0.05, 0.48, 0.38, 0.22, 0.42);
  shape.bezierCurveTo(0.08, 0.44, 0, 0.3, 0, 0.22);
  shape.bezierCurveTo(0, 0.3, -0.08, 0.44, -0.22, 0.42);
  shape.bezierCurveTo(-0.48, 0.38, -0.45, -0.05, 0, -0.35);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xbe123c,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.3,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

export function createSpringMesh(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.2, 0.22, 14),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.65 }),
  );
  base.position.y = 0.11;
  g.add(base);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.96, 0.18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  cap.position.y = 0.34;
  cap.name = 'cap';
  g.add(cap);

  const coil = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.08, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.9 }),
  );
  coil.rotation.x = Math.PI / 2;
  coil.position.y = 0.24;
  g.add(coil);

  return g;
}

export function createCrateMesh(textures: TextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    roughness: 0.85,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.78,
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), woodMat);
  box.position.y = 0.575;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  // Iron strap frame
  const strapH = new THREE.Mesh(new THREE.BoxGeometry(1.21, 0.14, 1.21), ironMat);
  strapH.position.y = 0.575;
  g.add(strapH);
  const strapTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 1.2), ironMat);
  strapTop.position.y = 1.1;
  g.add(strapTop);
  return g;
}

export interface PortalRig {
  group: THREE.Group;
  vortex: THREE.Mesh;
  beacon: THREE.Mesh;
  ring: THREE.Mesh;
  setActive: (active: boolean) => void;
}

export function createPortalGate(textures: TextureSet): PortalRig {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.78,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.88,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 2.8), stoneMat);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  group.add(plinth);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.2), stoneMat);
    pillar.position.set(side * 2.2, 2.8, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.38, 1.5), goldMat);
    cap.position.set(side * 2.2, 5.45, 0);
    group.add(cap);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 1.4), stoneMat);
  lintel.position.y = 5.9;
  lintel.castShadow = true;
  group.add(lintel);

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), goldMat);
  crest.position.y = 6.75;
  group.add(crest);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.14, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.22,
      metalness: 0.85,
    }),
  );
  ring.position.y = 3.0;
  group.add(ring);

  const vortexMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), vortexMat);
  vortex.position.y = 3.0;
  group.add(vortex);

  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, 32, 16, 1, true), beaconMat);
  beacon.position.y = 16;
  group.add(beacon);

  const setActive = (active: boolean) => {
    vortexMat.color.setHex(active ? 0x38bdf8 : 0x64748b);
    vortexMat.opacity = active ? 0.72 : 0.18;
    beaconMat.color.setHex(active ? 0x38bdf8 : 0xfbbf24);
    beaconMat.opacity = active ? 0.22 : 0.05;
  };

  setActive(false);
  return { group, vortex, beacon, ring, setActive };
}

export function createTreeMesh(
  kind: 'trees' | 'palms' | 'maple',
  palette: BiomePalette,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9, metalness: 0.02 });
  const leafA = new THREE.MeshStandardMaterial({ color: palette.foliageA, roughness: 0.82, metalness: 0.02 });
  const leafB = new THREE.MeshStandardMaterial({ color: palette.foliageB, roughness: 0.76, metalness: 0.02 });

  if (kind === 'palms') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.6, 7), trunkMat);
    trunk.position.y = 1.8;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 4), i % 2 === 0 ? leafA : leafB);
      frond.position.set(Math.cos(a) * 0.7 - 0.14, 3.45, Math.sin(a) * 0.7);
      frond.rotation.z = -Math.PI * 0.36;
      frond.rotation.y = -a;
      frond.castShadow = true;
      g.add(frond);
    }
  } else if (kind === 'maple') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 2.5, 7), trunkMat);
    trunk.position.y = 1.25;
    trunk.castShadow = true;
    g.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), leafA);
    crown1.position.y = 3.0;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafB);
    crown2.position.set(0.65, 3.45, 0.35);
    crown2.castShadow = true;
    const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), leafB);
    crown3.position.set(-0.62, 2.85, -0.35);
    crown3.castShadow = true;
    g.add(crown1, crown2, crown3);
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6), trunkMat);
    trunk.position.y = 0.7;
    trunk.castShadow = true;
    g.add(trunk);

    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 7), leafA);
    c1.position.y = 2.0;
    c1.castShadow = true;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.9, 7), leafB);
    c2.position.y = 3.15;
    c2.castShadow = true;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 7), leafA);
    c3.position.y = 4.1;
    c3.castShadow = true;
    g.add(c1, c2, c3);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createBrazierMesh(textures: TextureSet): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.72 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.25, 6), baseMat);
  stem.position.y = 0.625;
  stem.castShadow = true;
  g.add(stem);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.24, 0.34, 6), baseMat);
  bowl.position.y = 1.35;
  g.add(bowl);

  const flame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  flame.position.y = 1.66;
  flame.scale.set(0.85, 1.35, 0.85);
  flame.name = 'flame';
  g.add(flame);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  glow.position.y = 1.72;
  glow.scale.set(1.5, 1.5, 1);
  g.add(glow);

  return g;
}

export function createPillarMesh(textures: TextureSet, height = 3.2): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.8,
    metalness: 0.06,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.95), mat);
  base.position.y = 0.16;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, height - 0.6, 8), mat);
  shaft.position.y = 0.32 + (height - 0.6) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.95), mat);
  cap.position.y = height - 0.15;
  g.add(base, shaft, cap);
  return g;
}

export function createCheckpointMesh(): {
  group: THREE.Group;
  crystal: THREE.Mesh;
  setActivated: (on: boolean) => void;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.15 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.35, 8), stoneMat);
  base.position.y = 0.175;
  group.add(base);

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x334155,
    emissiveIntensity: 0.3,
    roughness: 0.2,
    metalness: 0.6,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
  crystal.scale.set(0.75, 1.5, 0.75);
  crystal.position.y = 1.2;
  group.add(crystal);

  const setActivated = (on: boolean) => {
    crystalMat.color.setHex(on ? 0x34d399 : 0x94a3b8);
    crystalMat.emissive.setHex(on ? 0x10b981 : 0x334155);
    crystalMat.emissiveIntensity = on ? 1.2 : 0.3;
  };
  return { group, crystal, setActivated };
}
