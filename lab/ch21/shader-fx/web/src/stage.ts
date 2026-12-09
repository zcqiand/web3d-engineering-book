/**
 * Demo stage built from programmatic primitives (fully reproducible, no
 * external assets). The scan effect does not care what it mounts on, which
 * is exactly the reuse contract of the component.
 */
import * as THREE from 'three';

export function makeDemoStage(): THREE.Group {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.35, 0.9, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x223044 }),
  );
  body.position.y = 1.1;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.28, 2),
    new THREE.MeshStandardMaterial({ color: 0x223044 }),
  );
  head.position.y = 1.95;
  group.add(head);

  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.5, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x2a3a52 }),
  );
  panel.position.set(0, 0.75, 0.32);
  group.add(panel);

  const armGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.9, 16);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x223044 });
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.62, 1.15, 0);
  leftArm.rotation.z = 0.35;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.62, 1.15, 0);
  rightArm.rotation.z = -0.35;
  group.add(rightArm);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 0.25, 32),
    new THREE.MeshStandardMaterial({ color: 0x1a2436 }),
  );
  base.position.y = 0.125;
  group.add(base);

  return group;
}
