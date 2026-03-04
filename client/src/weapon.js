import * as THREE from 'three';

const FIRE_COOLDOWN = 100; // ms

export class Weapon {
  constructor(camera, scene, isMobile = false) {
    this.camera = camera;
    this.scene = scene;
    this.isMobile = isMobile;
    this.lastFireTime = 0;
    this.onShoot = null; // callback(origin, direction)

    // Alien gun model
    const gunGroup = new THREE.Group();

    // Materials
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a2e, roughness: 0.2, metalness: 0.9
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x2d1b4e, roughness: 0.3, metalness: 0.7
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 0.8,
      roughness: 0.1, metalness: 0.3
    });
    const glowCoreMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 1.5,
      roughness: 0, metalness: 0
    });

    // Main body - tapered organic shape (wider at back, narrow at front)
    const bodyGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, shellMat);
    gunGroup.add(body);

    // Upper ridge / spine
    const ridgeGeo = new THREE.BoxGeometry(0.04, 0.06, 0.45);
    const ridge = new THREE.Mesh(ridgeGeo, accentMat);
    ridge.position.set(0, 0.06, -0.01);
    gunGroup.add(ridge);

    // Barrel - triple prong alien barrel
    const prongMat = shellMat;
    const prongPositions = [
      [0, 0.03, 0],
      [0.035, -0.02, 0],
      [-0.035, -0.02, 0],
    ];
    for (const [px, py] of prongPositions) {
      const prongGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.28, 5);
      prongGeo.rotateX(Math.PI / 2);
      const prong = new THREE.Mesh(prongGeo, prongMat);
      prong.position.set(px, py, -0.38);
      gunGroup.add(prong);
    }

    // Barrel convergence ring
    const ringGeo = new THREE.TorusGeometry(0.04, 0.01, 6, 6);
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.position.set(0, 0, -0.48);
    gunGroup.add(ring);

    // Glowing energy core (visible between body gap)
    const coreGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const core = new THREE.Mesh(coreGeo, glowCoreMat);
    core.position.set(0, 0, -0.05);
    gunGroup.add(core);
    this.energyCore = core;

    // Side glowing veins (left and right)
    for (const side of [-1, 1]) {
      const veinGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.35, 4);
      veinGeo.rotateX(Math.PI / 2);
      const vein = new THREE.Mesh(veinGeo, glowMat);
      vein.position.set(side * 0.07, 0, -0.05);
      gunGroup.add(vein);
    }

    // Handle - curved organic grip
    const handleGeo = new THREE.CylinderGeometry(0.035, 0.03, 0.2, 6);
    const handle = new THREE.Mesh(handleGeo, accentMat);
    handle.position.set(0, -0.15, 0.08);
    handle.rotation.x = 0.25;
    gunGroup.add(handle);

    // Handle glow strip
    const handleGlowGeo = new THREE.BoxGeometry(0.01, 0.18, 0.015);
    const handleGlow = new THREE.Mesh(handleGlowGeo, glowMat);
    handleGlow.position.set(0, -0.15, 0.065);
    handleGlow.rotation.x = 0.25;
    gunGroup.add(handleGlow);

    // Ambient glow light on the gun itself
    const gunGlow = new THREE.PointLight(0x00ffcc, 0.3, 2);
    gunGlow.position.set(0, 0, -0.1);
    gunGroup.add(gunGlow);

    gunGroup.position.set(0.3, -0.25, -0.5);
    this.gunModel = gunGroup;
    this.gunOriginalPos = gunGroup.position.clone();
    this.camera.add(gunGroup);

    // Muzzle flash light - alien green/cyan
    this.flashLight = new THREE.PointLight(0x00ffaa, 0, 6);
    this.flashLight.position.set(0, 0, -0.55);
    gunGroup.add(this.flashLight);

    // Muzzle flash sprite - alien energy burst
    const flashGeo = new THREE.PlaneGeometry(0.18, 0.18);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0x00ffcc, transparent: true, opacity: 0
    });
    this.flashSprite = new THREE.Mesh(flashGeo, flashMat);
    this.flashSprite.position.set(0, 0, -0.58);
    gunGroup.add(this.flashSprite);

    // Pulse timer for energy core idle animation
    this.pulseTime = 0;

    // Recoil state
    this.recoilZ = 0;
    this.recoilY = 0;
    this.flashTimer = 0;

    // Track mouse button held state for automatic fire
    this.mouseHeld = false;
    this._onDown = (e) => { if (e.button === 0) this.mouseHeld = true; };
    this._onUp = (e) => { if (e.button === 0) this.mouseHeld = false; };
    document.addEventListener('pointerdown', this._onDown);
    document.addEventListener('pointerup', this._onUp);
  }

  fire() {
    const now = performance.now();
    if (now - this.lastFireTime < FIRE_COOLDOWN) return;
    this.lastFireTime = now;

    // Get ray from camera center
    const origin = new THREE.Vector3();
    const direction = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    this.camera.getWorldDirection(direction);

    // Alien muzzle flash
    this.flashLight.intensity = 4;
    this.flashSprite.material.opacity = 1;
    this.flashTimer = 0.08;
    // Pulse the core bright on fire
    if (this.energyCore) {
      this.energyCore.material.emissiveIntensity = 4;
    }

    // Recoil kick
    this.recoilZ = 0.15;
    this.recoilY = 0.04;

    // Notify game
    if (this.onShoot) {
      this.onShoot(
        { x: origin.x, y: origin.y, z: origin.z },
        { x: direction.x, y: direction.y, z: direction.z }
      );
    }
  }

  update(dt) {
    // Auto-fire while mouse is held down
    if (this.mouseHeld) {
      this.fire();
    }

    // Muzzle flash fade
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashLight.intensity = 0;
        this.flashSprite.material.opacity = 0;
      }
    }

    // Recoil animation - kick back and up, then spring back
    if (this.recoilZ > 0) {
      this.recoilZ -= dt * 1.2;
      if (this.recoilZ < 0) this.recoilZ = 0;
    }
    if (this.recoilY > 0) {
      this.recoilY -= dt * 0.4;
      if (this.recoilY < 0) this.recoilY = 0;
    }

    this.gunModel.position.z = this.gunOriginalPos.z + this.recoilZ;
    this.gunModel.position.y = this.gunOriginalPos.y + this.recoilY;
    this.gunModel.rotation.x = -this.recoilY * 3;

    // Idle energy core pulse
    this.pulseTime += dt;
    if (this.energyCore) {
      const pulse = 0.8 + Math.sin(this.pulseTime * 3) * 0.4;
      this.energyCore.material.emissiveIntensity = Math.max(pulse, this.energyCore.material.emissiveIntensity * 0.92);
    }
  }

  destroy() {
    document.removeEventListener('pointerdown', this._onDown);
    document.removeEventListener('pointerup', this._onUp);
    this.camera.remove(this.gunModel);
  }
}
