import * as THREE from 'three';

export class Opponent {
  constructor(scene) {
    this.scene = scene;

    // Simple humanoid model
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(0.6, 0.9, 0.4);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcc3333, roughness: 0.6 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    group.add(body);

    // Head
    const headGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xddaa88, roughness: 0.6 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.75;
    head.castShadow = true;
    group.add(head);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.2, 0.6, 0.25);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.7 });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.15, 0.3, 0);
    group.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.15, 0.3, 0);
    group.add(rightLeg);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.7, 0.22);
    const leftArm = new THREE.Mesh(armGeo, bodyMat);
    leftArm.position.set(-0.45, 1.1, 0);
    group.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, bodyMat);
    rightArm.position.set(0.45, 1.1, 0);
    group.add(rightArm);

    this.model = group;
    this.model.visible = false;
    scene.add(this.model);

    // Interpolation state
    this.targetPos = new THREE.Vector3();
    this.targetRotY = 0;
    this.currentPos = new THREE.Vector3();
    this.currentRotY = 0;
    this.visible = false;

    // Hit flash
    this.bodyMat = bodyMat;
    this.originalColor = 0xcc3333;
  }

  setPosition(x, y, z, rotY) {
    this.targetPos.set(x, 0, z);  // y is always 0 (ground level)
    this.targetRotY = rotY;
    if (!this.visible) {
      this.visible = true;
      this.model.visible = true;
      this.currentPos.copy(this.targetPos);
      this.currentRotY = rotY;
    }
  }

  update(dt) {
    if (!this.visible) return;

    // Interpolate position
    this.currentPos.lerp(this.targetPos, Math.min(1, dt * 15));
    this.model.position.copy(this.currentPos);

    // Interpolate rotation
    let rotDiff = this.targetRotY - this.currentRotY;
    // Wrap around
    while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
    while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
    this.currentRotY += rotDiff * Math.min(1, dt * 15);
    this.model.rotation.y = this.currentRotY;
  }

  showHit() {
    this.bodyMat.color.setHex(0xffffff);
    setTimeout(() => {
      this.bodyMat.color.setHex(this.originalColor);
    }, 100);
  }

  hide() {
    this.visible = false;
    this.model.visible = false;
  }

  getHitBox() {
    // Return a bounding box for server-side-style hit detection (client visual only)
    const box = new THREE.Box3();
    box.setFromCenterAndSize(
      new THREE.Vector3(this.currentPos.x, 1, this.currentPos.z),
      new THREE.Vector3(0.8, 2, 0.8)
    );
    return box;
  }

  destroy() {
    this.scene.remove(this.model);
  }
}
