import * as THREE from "three";

export type ThreeStageId = "angkor_sanctuary" | "celestial_sky_arch" | "cyber_cinema_rig";
export type MaterialFinishId = "royal_gold" | "sacred_jade" | "cyber_titanium";
export type LightingMoodId = "golden_dawn" | "neon_midnight" | "celestial_cyan";

export interface ExplodablePartRef {
  object: THREE.Object3D;
  baseY: number;
  baseZ: number;
  explodeY: number;
  explodeZ: number;
}

export interface ThreeStageHandle {
  root: THREE.Group;
  explodableParts: ExplodablePartRef[];
  accentGroup: THREE.Group;
  particlesMesh: THREE.InstancedMesh;
  particleSeeds: Float32Array;
  finishMaterials: THREE.MeshPhysicalMaterial[];
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function createStoneTextures(maxAnisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;
  cCtx.fillStyle = "#5c5346";
  cCtx.fillRect(0, 0, size, size);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Subtle carved ashlar stone courses & grain
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    cCtx.strokeStyle = "rgba(24, 20, 16, 0.45)";
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();

    bCtx.strokeStyle = "#353535";
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    const offset = (row % 2) * 32;
    for (let col = 0; col < 4; col++) {
      const x = (col * 64 + offset) % size;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x, y + 32);
      cCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + 32);
      bCtx.stroke();
    }
  }

  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const shade = 75 + ((i * 29) % 45);
    cCtx.fillStyle = `rgba(${shade + 12}, ${shade + 4}, ${shade - 8}, 0.25)`;
    cCtx.fillRect(x, y, 2, 2);
    const bVal = 110 + ((i * 19) % 40);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 3);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

export function createBrushedMetalMap(maxAnisotropy: number) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#484848";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = 50 + ((y * 37) % 38);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
  grad.addColorStop(0.5, "rgba(0, 0, 0, 0.28)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function getFinishPalette(finishId: MaterialFinishId) {
  if (finishId === "sacred_jade") {
    return {
      primary: 0x10b981,
      metalness: 0.72,
      roughness: 0.2,
      clearcoat: 0.9,
      accentEmissive: 0x34d399
    };
  }
  if (finishId === "cyber_titanium") {
    return {
      primary: 0x38bdf8,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.65,
      accentEmissive: 0x22d3ee
    };
  }
  return {
    primary: 0xf59e0b,
    metalness: 0.94,
    roughness: 0.15,
    clearcoat: 0.75,
    accentEmissive: 0xfbbf24
  };
}

export function applyFinishToStage(materials: THREE.MeshPhysicalMaterial[], finishId: MaterialFinishId) {
  const pal = getFinishPalette(finishId);
  for (const mat of materials) {
    mat.color.setHex(pal.primary);
    mat.metalness = pal.metalness;
    mat.roughness = pal.roughness;
    mat.clearcoat = pal.clearcoat;
    mat.needsUpdate = true;
  }
}

function createOctagonShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export function buildThreeStage(
  stageId: ThreeStageId,
  finishId: MaterialFinishId,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): ThreeStageHandle {
  const root = new THREE.Group();
  const accentGroup = new THREE.Group();
  const explodableParts: ExplodablePartRef[] = [];
  const finishMaterials: THREE.MeshPhysicalMaterial[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };
  const addExplodable = (obj: THREE.Object3D, explodeY: number, explodeZ = 0) => {
    explodableParts.push({
      object: obj,
      baseY: obj.position.y,
      baseZ: obj.position.z,
      explodeY,
      explodeZ
    });
  };

  const { colorMap: stoneColor, bumpMap: stoneBump } = createStoneTextures(maxAnisotropy);
  const brushedMap = createBrushedMetalMap(maxAnisotropy);
  const contactTex = createContactShadowTexture();
  disposableTextures.push(stoneColor, stoneBump, brushedMap, contactTex);

  const pal = getFinishPalette(finishId);

  const matteStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b7265,
      map: stoneColor,
      bumpMap: stoneBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.04
    })
  );

  const darkBasaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.14
    })
  );

  const heroFinishMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: pal.primary,
      metalness: pal.metalness,
      roughness: pal.roughness,
      roughnessMap: brushedMap,
      anisotropy: 0.82,
      anisotropyRotation: Math.PI * 0.25,
      clearcoat: pal.clearcoat,
      clearcoatRoughness: 0.12
    })
  );
  finishMaterials.push(heroFinishMat);

  const crystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      metalness: 0.05,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 1.0,
      ior: 1.65,
      thickness: 1.2,
      attenuationColor: new THREE.Color(0x0ea5e9),
      attenuationDistance: 2.0,
      clearcoat: 1.0,
      emissive: 0x0891b2,
      emissiveIntensity: 0.35
    })
  );

  const glowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.accentEmissive,
      emissive: pal.accentEmissive,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.2
    })
  );

  // Extended grounded terrace & horizon ring (zero floating rectangle room)
  const terrainGeo = trackGeo(new THREE.CircleGeometry(42, 64));
  terrainGeo.rotateX(-Math.PI / 2);
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.92,
      metalness: 0.06
    })
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.position.y = -0.04;
  terrain.receiveShadow = !isSoftwareGl;
  root.add(terrain);

  // Soft contact shadow plane directly beneath hero assembly
  const contactGeo = trackGeo(new THREE.PlaneGeometry(8.8, 8.8));
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5
    })
  );
  const contactPlane = new THREE.Mesh(contactGeo, contactMat);
  contactPlane.position.y = 0.01;
  root.add(contactPlane);

  if (stageId === "angkor_sanctuary") {
    // 1. Primary stepped sandstone dais (ExtrudeGeometry with bevels)
    const daisGeo = trackGeo(
      new THREE.ExtrudeGeometry(createOctagonShape(3.5), {
        depth: 0.38,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.08,
        bevelSegments: 2
      })
    );
    daisGeo.rotateX(-Math.PI / 2);
    const dais = new THREE.Mesh(daisGeo, matteStoneMat);
    dais.position.y = 0.02;
    dais.castShadow = !isSoftwareGl;
    dais.receiveShadow = !isSoftwareGl;
    root.add(dais);
    addExplodable(dais, -0.15);

    // 2. Inner golden sanctuary plinth (offset by >= 0.02 so no Z-fighting)
    const innerGeo = trackGeo(
      new THREE.ExtrudeGeometry(createOctagonShape(2.2), {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.05,
        bevelSegments: 2
      })
    );
    innerGeo.rotateX(-Math.PI / 2);
    const innerPlinth = new THREE.Mesh(innerGeo, darkBasaltMat);
    innerPlinth.position.y = 0.44;
    innerPlinth.castShadow = !isSoftwareGl;
    innerPlinth.receiveShadow = !isSoftwareGl;
    root.add(innerPlinth);
    addExplodable(innerPlinth, 0.35);

    // 3. Four lotus-turned carved columns (LatheGeometry)
    const colProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.26, 0.0),
      new THREE.Vector2(0.24, 0.16),
      new THREE.Vector2(0.16, 0.28),
      new THREE.Vector2(0.14, 1.9),
      new THREE.Vector2(0.22, 2.08),
      new THREE.Vector2(0.27, 2.2),
      new THREE.Vector2(0.0, 2.2)
    ];
    const colGeo = trackGeo(new THREE.LatheGeometry(colProfile, 24));
    colGeo.computeVertexNormals();
    const pillarOffsets = [
      [-1.45, -1.45],
      [1.45, -1.45],
      [1.45, 1.45],
      [-1.45, 1.45]
    ];
    for (const [px, pz] of pillarOffsets) {
      const col = new THREE.Mesh(colGeo, matteStoneMat);
      col.position.set(px, 0.72, pz);
      col.castShadow = !isSoftwareGl;
      col.receiveShadow = !isSoftwareGl;
      root.add(col);
      addExplodable(col, 0.9, Math.sign(pz) * 0.45);
    }

    // 4. Stepped Khmer Prang Crown Tower (LatheGeometry)
    const spireProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.45, 0.0),
      new THREE.Vector2(1.42, 0.22),
      new THREE.Vector2(1.12, 0.42),
      new THREE.Vector2(1.16, 0.65),
      new THREE.Vector2(0.84, 0.92),
      new THREE.Vector2(0.88, 1.16),
      new THREE.Vector2(0.55, 1.48),
      new THREE.Vector2(0.32, 1.88),
      new THREE.Vector2(0.11, 2.38),
      new THREE.Vector2(0.0, 2.68)
    ];
    const spireGeo = trackGeo(new THREE.LatheGeometry(spireProfile, 28));
    spireGeo.computeVertexNormals();
    const spire = new THREE.Mesh(spireGeo, heroFinishMat);
    spire.position.y = 2.94;
    spire.castShadow = !isSoftwareGl;
    root.add(spire);
    addExplodable(spire, 1.9);

    // 5. Roof frieze ring
    const friezeGeo = trackGeo(
      new THREE.ExtrudeGeometry(createOctagonShape(1.92), {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.06,
        bevelSegments: 2
      })
    );
    friezeGeo.rotateX(-Math.PI / 2);
    const frieze = new THREE.Mesh(friezeGeo, darkBasaltMat);
    frieze.position.y = 2.68;
    frieze.castShadow = !isSoftwareGl;
    root.add(frieze);
    addExplodable(frieze, 1.4);

    // 6. Central Floating Sacred Crystal & Lotus Altar
    const lotusGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.45, 0.0),
          new THREE.Vector2(0.52, 0.16),
          new THREE.Vector2(0.32, 0.34),
          new THREE.Vector2(0.0, 0.36)
        ],
        24
      )
    );
    const lotusBase = new THREE.Mesh(lotusGeo, heroFinishMat);
    lotusBase.position.y = 0.72;
    lotusBase.castShadow = !isSoftwareGl;
    root.add(lotusBase);

    const orbGeo = trackGeo(new THREE.IcosahedronGeometry(0.42, 2));
    const orb = new THREE.Mesh(orbGeo, crystalMat);
    orb.position.y = 1.58;
    orb.renderOrder = 2;
    accentGroup.add(orb);

    const haloGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.032, 16, 48));
    const halo = new THREE.Mesh(haloGeo, glowMat);
    halo.position.y = 1.58;
    halo.rotation.x = Math.PI * 0.32;
    accentGroup.add(halo);
    root.add(accentGroup);
    addExplodable(accentGroup, 1.15);

    // 7. Twin Naga curved balustrades (TubeGeometry along CatmullRomCurve3)
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 1.1, 0.44, 1.9),
        new THREE.Vector3(side * 1.25, 0.68, 2.55),
        new THREE.Vector3(side * 1.18, 0.95, 3.1),
        new THREE.Vector3(side * 1.05, 1.25, 3.35)
      ]);
      const nagaGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.09, 12, false));
      const naga = new THREE.Mesh(nagaGeo, heroFinishMat);
      naga.castShadow = !isSoftwareGl;
      root.add(naga);
      addExplodable(naga, 0.3, side * 0.4);
    }
  } else if (stageId === "celestial_sky_arch") {
    // 1. Stepped Jade Platform
    const baseGeo = trackGeo(
      new THREE.ExtrudeGeometry(createOctagonShape(3.6), {
        depth: 0.32,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.08,
        bevelSegments: 2
      })
    );
    baseGeo.rotateX(-Math.PI / 2);
    const base = new THREE.Mesh(baseGeo, darkBasaltMat);
    base.position.y = 0.02;
    base.receiveShadow = !isSoftwareGl;
    root.add(base);
    addExplodable(base, -0.15);

    // 2. Twin Sculpted Jade Gate Pillars (LatheGeometry)
    const gateColGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.32, 0),
          new THREE.Vector2(0.24, 0.25),
          new THREE.Vector2(0.19, 2.95),
          new THREE.Vector2(0.3, 3.18),
          new THREE.Vector2(0, 3.22)
        ],
        24
      )
    );
    for (const sx of [-1.75, 1.75]) {
      const pillar = new THREE.Mesh(gateColGeo, heroFinishMat);
      pillar.position.set(sx, 0.36, 0);
      pillar.castShadow = !isSoftwareGl;
      root.add(pillar);
      addExplodable(pillar, 0.65);
    }

    // 3. Sweeping Curved Imperial Arch Beam (TubeGeometry)
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.85, 3.85, 0),
      new THREE.Vector3(-1.5, 3.42, 0),
      new THREE.Vector3(0, 3.68, 0),
      new THREE.Vector3(1.5, 3.42, 0),
      new THREE.Vector3(2.85, 3.85, 0)
    ]);
    const archGeo = trackGeo(new THREE.TubeGeometry(archCurve, 40, 0.16, 16, false));
    const arch = new THREE.Mesh(archGeo, heroFinishMat);
    arch.castShadow = !isSoftwareGl;
    root.add(arch);
    addExplodable(arch, 1.55);

    // 4. Secondary Lower Beam
    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.35, 3.15, 0),
      new THREE.Vector3(0, 2.98, 0),
      new THREE.Vector3(2.35, 3.15, 0)
    ]);
    const lowerBeamGeo = trackGeo(new THREE.TubeGeometry(lowerCurve, 28, 0.11, 14, false));
    const lowerBeam = new THREE.Mesh(lowerBeamGeo, matteStoneMat);
    root.add(lowerBeam);
    addExplodable(lowerBeam, 1.2);

    // 5. Twin Hanging Celestial Lanterns
    const lanternGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.14, 0.04),
          new THREE.Vector2(0.24, 0.22),
          new THREE.Vector2(0.24, 0.42),
          new THREE.Vector2(0.12, 0.58),
          new THREE.Vector2(0, 0.62)
        ],
        20
      )
    );
    for (const lx of [-1.2, 1.2]) {
      const lantern = new THREE.Mesh(lanternGeo, glowMat);
      lantern.position.set(lx, 2.28, 0);
      root.add(lantern);
      addExplodable(lantern, 1.05);
    }

    // 6. Orbiting Celestial Portal Halo
    const portalRingGeo = trackGeo(new THREE.TorusGeometry(1.05, 0.045, 16, 64));
    const portalRing = new THREE.Mesh(portalRingGeo, heroFinishMat);
    portalRing.position.y = 1.75;
    accentGroup.add(portalRing);

    const coreCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.44, 1));
    const coreCrystal = new THREE.Mesh(coreCrystalGeo, crystalMat);
    coreCrystal.position.y = 1.75;
    accentGroup.add(coreCrystal);
    root.add(accentGroup);
    addExplodable(accentGroup, 0.9);
  } else {
    // cyber_cinema_rig: Robotic Anamorphic Cinema Camera & Neon Stage
    // 1. Octagonal Neon Turntable Dais
    const stageGeo = trackGeo(
      new THREE.ExtrudeGeometry(createOctagonShape(3.4), {
        depth: 0.28,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.07,
        bevelSegments: 2
      })
    );
    stageGeo.rotateX(-Math.PI / 2);
    const stageMesh = new THREE.Mesh(stageGeo, darkBasaltMat);
    stageMesh.position.y = 0.02;
    stageMesh.receiveShadow = !isSoftwareGl;
    root.add(stageMesh);
    addExplodable(stageMesh, -0.15);

    // 2. Luminous Stage Perimeter Ring
    const stageRingGeo = trackGeo(new THREE.TorusGeometry(2.65, 0.04, 16, 64));
    stageRingGeo.rotateX(Math.PI / 2);
    const stageRing = new THREE.Mesh(stageRingGeo, glowMat);
    stageRing.position.y = 0.34;
    root.add(stageRing);

    // 3. Articulated Camera Pedestal Column (LatheGeometry)
    const pedGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.75, 0),
          new THREE.Vector2(0.62, 0.25),
          new THREE.Vector2(0.28, 0.55),
          new THREE.Vector2(0.24, 1.5),
          new THREE.Vector2(0.4, 1.65),
          new THREE.Vector2(0, 1.65)
        ],
        24
      )
    );
    const ped = new THREE.Mesh(pedGeo, heroFinishMat);
    ped.position.y = 0.34;
    ped.castShadow = !isSoftwareGl;
    root.add(ped);
    addExplodable(ped, 0.45);

    // 4. Curved Crane Boom (TubeGeometry)
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, 1.75, 0),
      new THREE.Vector3(-0.3, 2.05, 0),
      new THREE.Vector3(0.85, 2.35, 0.25)
    ]);
    const boomGeo = trackGeo(new THREE.TubeGeometry(boomCurve, 28, 0.1, 14, false));
    const boom = new THREE.Mesh(boomGeo, matteStoneMat);
    boom.castShadow = !isSoftwareGl;
    root.add(boom);
    addExplodable(boom, 1.0);

    // 5. Cinema Camera Body + Anamorphic Sapphire Lens (ExtrudeGeometry + LatheGeometry)
    const camShape = new THREE.Shape();
    camShape.moveTo(-0.48, -0.32);
    camShape.lineTo(0.48, -0.32);
    camShape.lineTo(0.48, 0.32);
    camShape.lineTo(-0.48, 0.32);
    camShape.closePath();

    const camBodyGeo = trackGeo(
      new THREE.ExtrudeGeometry(camShape, {
        depth: 0.72,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 2
      })
    );
    camBodyGeo.center();
    const camBody = new THREE.Mesh(camBodyGeo, darkBasaltMat);
    camBody.position.set(0.85, 2.42, 0.25);
    camBody.castShadow = !isSoftwareGl;
    root.add(camBody);
    addExplodable(camBody, 1.45);

    const lensBarrelGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.18, 0),
          new THREE.Vector2(0.24, 0.15),
          new THREE.Vector2(0.27, 0.48),
          new THREE.Vector2(0.22, 0.56)
        ],
        24
      )
    );
    lensBarrelGeo.rotateX(Math.PI / 2);
    const lensBarrel = new THREE.Mesh(lensBarrelGeo, heroFinishMat);
    lensBarrel.position.set(0.85, 2.42, 0.65);
    root.add(lensBarrel);
    addExplodable(lensBarrel, 1.45, 0.55);

    const opticLensGeo = trackGeo(new THREE.SphereGeometry(0.19, 24, 24));
    const opticLens = new THREE.Mesh(opticLensGeo, crystalMat);
    opticLens.position.set(0.85, 2.42, 1.15);
    accentGroup.add(opticLens);

    // 6. Overhead Neon Studio Halo Truss
    const trussGeo = trackGeo(new THREE.TorusGeometry(2.2, 0.05, 16, 64));
    trussGeo.rotateX(Math.PI / 2);
    const truss = new THREE.Mesh(trussGeo, glowMat);
    truss.position.y = 3.85;
    accentGroup.add(truss);
    root.add(accentGroup);
    addExplodable(accentGroup, 1.9);
  }

  // Instanced floating energy motes / lanterns (64 instances with color variation & computeBoundingSphere)
  const particleCount = 64;
  const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
  const particleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false
    })
  );
  const particlesMesh = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  const particleSeeds = new Float32Array(particleCount * 4);
  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2 + (i % 5) * 0.4;
    const radius = 2.4 + ((i * 19) % 100) / 22;
    const height = 0.5 + ((i * 31) % 100) / 24;
    const scale = 0.75 + ((i * 13) % 30) / 100; // ±15% natural scale variation

    particleSeeds[i * 4 + 0] = angle;
    particleSeeds[i * 4 + 1] = radius;
    particleSeeds[i * 4 + 2] = height;
    particleSeeds[i * 4 + 3] = scale;

    _dummy.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
    _dummy.scale.setScalar(scale);
    _dummy.updateMatrix();
    particlesMesh.setMatrixAt(i, _dummy.matrix);

    if (i % 3 === 0) _color.setHex(0xfde047);
    else if (i % 3 === 1) _color.setHex(0x67e8f9);
    else _color.setHex(0xf59e0b);
    particlesMesh.setColorAt(i, _color);
  }
  particlesMesh.instanceMatrix.needsUpdate = true;
  if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
  particlesMesh.computeBoundingSphere();
  particlesMesh.frustumCulled = false;
  root.add(particlesMesh);

  return {
    root,
    explodableParts,
    accentGroup,
    particlesMesh,
    particleSeeds,
    finishMaterials,
    dispose: () => {
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
    }
  };
}
