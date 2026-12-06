import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type Scene,
} from "three";
import { floorY, workshop } from "./layout";

/** Tile joints carry through the walkways between the stations. */
function floorTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#cfc6c9";
  context.fillRect(0, 0, size, 3);
  context.fillRect(0, 0, 3, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(
    (workshop.right - workshop.left) / 5,
    (workshop.front - workshop.back) / 5,
  );
  texture.anisotropy = 4;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function mountWorkshop(scene: Scene) {
  const floor = floorTexture();
  const groundGeometry = new PlaneGeometry(
    workshop.right - workshop.left + 1,
    workshop.front - workshop.back + 1,
  );
  const groundMaterial = new MeshStandardMaterial({
    color: 0x58555a,
    map: floor,
    roughness: 0.95,
    metalness: 0,
  });
  const ground = new Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(
    (workshop.right + workshop.left) / 2,
    floorY,
    (workshop.front + workshop.back) / 2,
  );
  ground.receiveShadow = true;
  scene.add(ground);

  const railMaterial = new MeshStandardMaterial({
    color: 0x9a7650,
    roughness: 0.7,
    metalness: 0.2,
  });
  const room = new Group();
  room.name = "Found42 shared workshop";
  const { left, right, back, front, ceiling } = workshop;
  const width = right - left;
  const depth = front - back;
  const midpointX = (left + right) / 2;
  const midpointZ = (back + front) / 2;
  const geometry = new BoxGeometry();
  const iron = new MeshStandardMaterial({ color: 0x343a40, roughness: 0.75 });
  const girder = new MeshStandardMaterial({ color: 0x273d49, roughness: 0.62 });
  const wall = new MeshStandardMaterial({ color: 0x273839, roughness: 0.9 });
  const glass = new MeshStandardMaterial({
    color: 0x50737d,
    roughness: 0.48,
    emissive: 0x578395,
    emissiveIntensity: 0.35,
  });
  const practical = new MeshBasicMaterial({
    color: 0xffd6a0,
    toneMapped: false,
  });
  const batches = new Map<Material, Matrix4[]>();
  const banks: InstancedMesh[] = [];
  const cast = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: Material,
  ) => {
    let batch = batches.get(finish);
    if (!batch) {
      batch = [];
      batches.set(finish, batch);
    }
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  };

  cast(midpointX, ceiling + 0.4, midpointZ, width + 1, 0.8, depth + 1, iron);
  for (const z of [back, front])
    cast(midpointX, ceiling / 2, z, width, ceiling, 0.65, wall);
  for (const x of [left, right])
    cast(x, ceiling / 2, midpointZ, 0.65, ceiling, depth, wall);

  // Long walls with high, cool clerestory panels and a common brass datum.
  for (const z of [back + 0.4, front - 0.4]) {
    cast(midpointX, 4.4, z, width, 0.16, 0.21, railMaterial);
    for (let x = left + 7; x < right; x += 13.5) {
      cast(x, 8.9, z, 8.1, 4.7, 0.22, glass);
      cast(x, 8.9, z + (z > 0 ? -0.19 : 0.19), 0.13, 5.1, 0.35, girder);
      cast(x - 4.4, 8.6, z, 0.55, 17.2, 0.68, girder);
    }
  }
  for (const x of [left + 0.4, right - 0.4]) {
    cast(x, 4.4, midpointZ, 0.21, 0.16, depth, railMaterial);
    for (let z = back + 7; z < front; z += 14)
      cast(x, 8.8, z, 0.22, 4.4, 8.8, glass);
  }
  for (let x = left + 11; x < right; x += 23) {
    cast(x, ceiling - 0.55, midpointZ, 0.66, 0.9, depth, girder);
    for (const z of [-5, 16, 43, 68]) {
      cast(x, ceiling - 1.28, z, 2.1, 0.55, 0.75, iron);
      cast(x, ceiling - 1.58, z, 1.74, 0.08, 0.52, practical);
    }
  }

  // Bridges and grounded supply carts continue the press's visual vocabulary.
  for (const z of [12, 40, 67]) {
    cast(midpointX, floorY + 0.005, z, width, 0.012, 1.12, iron);
    for (const side of [-0.34, 0.34])
      cast(
        midpointX,
        floorY + 0.014,
        z + side,
        width,
        0.016,
        0.1,
        railMaterial,
      );
    for (let x = left + 2; x < right - 1; x += 1.65)
      cast(x, floorY + 0.014, z, 0.27, 0.016, 1.21, girder);
  }
  for (const [x, z] of [
    [17, 12],
    [49, 14],
    [71, 40],
    [41, 40],
    [55, 69],
    [81, 69],
  ]) {
    cast(x, floorY + 0.27, z, 2.55, 0.22, 1.24, iron);
    cast(x, floorY + 0.69, z, 2.03, 0.65, 0.95, girder);
    for (const side of [-0.86, 0.86]) {
      cast(x + side, floorY + 0.15, z, 0.32, 0.3, 1.02, iron);
      cast(
        x + side * 0.7,
        floorY + 0.71,
        z + 0.495,
        0.055,
        0.55,
        0.03,
        railMaterial,
      );
    }
  }
  for (const [x, z] of [
    [19, 16],
    [51, 16],
    [83, 16],
    [17, 43],
    [54, 43],
    [79, 43],
    [18, 69],
    [70, 69],
  ]) {
    cast(x, floorY + 0.94, z, 6.15, 0.16, 1.64, girder);
    for (const side of [-2.76, 2.76]) {
      cast(x + side, floorY + 0.44, z, 0.24, 0.88, 1.49, iron);
      cast(x + side, floorY + 0.04, z, 0.44, 0.08, 1.68, iron);
    }
    for (let index = 0; index < 3; index++) {
      cast(
        x - 1.85 + index * 1.82,
        floorY + 1.18,
        z,
        1.3,
        0.32,
        1.04,
        index % 2 === 0 ? girder : iron,
      );
      cast(
        x - 1.85 + index * 1.82,
        floorY + 1.29,
        z + 0.55,
        0.56,
        0.09,
        0.085,
        railMaterial,
      );
    }
  }

  for (const [material, transforms] of batches) {
    const bank = new InstancedMesh(geometry, material, transforms.length);
    transforms.forEach((matrix, index) => bank.setMatrixAt(index, matrix));
    bank.receiveShadow = true;
    room.add(bank);
    banks.push(bank);
  }
  scene.add(room);
  return () => {
    ground.removeFromParent();
    room.removeFromParent();
    for (const bank of banks) bank.dispose();
    for (const resource of [
      groundGeometry,
      groundMaterial,
      floor,
      geometry,
      iron,
      girder,
      wall,
      glass,
      practical,
      railMaterial,
    ])
      resource.dispose();
  };
}
