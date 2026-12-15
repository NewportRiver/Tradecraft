import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { ResourceType, ResourceNode } from '../types';

export class GameEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  world: CANNON.World;
  playerBody: CANNON.Body;
  playerMesh: THREE.Mesh;
  keys: Record<string, boolean> = {};
  joystickVector: { x: number, y: number } = { x: 0, y: 0 };
  onMove: (pos: { x: number, y: number, z: number }, rot: { x: number, y: number, z: number }) => void;
  onGather: (type: ResourceType, amount: number) => void;
  resourceNodes: Map<string, { body: CANNON.Body, mesh: THREE.Mesh, data: ResourceNode }> = new Map();
  private animationFrameId: number | null = null;
  private resizeObserver: ResizeObserver;
  private handleKeyDown: (e: KeyboardEvent) => void;
  private handleKeyUp: (e: KeyboardEvent) => void;
  private lastMoveEmitMs = 0;
  private lastEmittedPos = { x: NaN, y: NaN, z: NaN };
  private disposed = false;

  constructor(container: HTMLElement, onMove: any, onGather: (type: ResourceType, amount: number) => void) {
    this.onMove = onMove;
    this.onGather = onGather;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a0a); // Darker background for better contrast

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.1, 10000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    // Ensure the canvas fills the container
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.top = '0';
    this.renderer.domElement.style.left = '0';

    // Initial render to confirm graphics
    this.renderer.render(this.scene, this.camera);

    // Handle Resizing
    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.render(this.scene, this.camera);
    });
    this.resizeObserver.observe(container);

    // Physics
    this.world = new CANNON.World();
    this.world.gravity.set(0, -9.82, 0);

    // Ground
    const groundShape = new CANNON.Plane();
    const groundBody = new CANNON.Body({ mass: 0 });
    groundBody.addShape(groundShape);
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    const groundGeometry = new THREE.PlaneGeometry(1000, 1000);
    const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x3a5a40 });
    const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
    groundMesh.rotation.x = -Math.PI / 2;
    this.scene.add(groundMesh);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
    sunLight.position.set(100, 100, 50);
    this.scene.add(sunLight);

    // Player
    const playerShape = new CANNON.Box(new CANNON.Vec3(0.5, 1, 0.5));
    this.playerBody = new CANNON.Body({ mass: 1 });
    this.playerBody.addShape(playerShape);
    this.playerBody.position.set(0, 5, 0);
    this.world.addBody(this.playerBody);

    const playerGeometry = new THREE.BoxGeometry(1, 2, 1);
    const playerMaterial = new THREE.MeshStandardMaterial({ color: 0xff0000 });
    this.playerMesh = new THREE.Mesh(playerGeometry, playerMaterial);
    this.scene.add(this.playerMesh);

    this.handleKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyE') this.interact();
    };
    this.handleKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.animate();
  }

  interact() {
    // Check for nearby resource nodes
    const interactRange = 3;
    this.resourceNodes.forEach((node, id) => {
      const dist = this.playerMesh.position.distanceTo(node.mesh.position);
      if (dist < interactRange) {
        this.gatherResource(id);
      }
    });
  }

  gatherResource(id: string) {
    const node = this.resourceNodes.get(id);
    if (!node) return;

    const gatherAmount = 10;
    node.data.amount -= gatherAmount;
    this.onGather(node.data.type, gatherAmount);

    // Visual feedback
    node.mesh.scale.multiplyScalar(0.9);

    if (node.data.amount <= 0) {
      this.scene.remove(node.mesh);
      this.world.removeBody(node.body);
      this.resourceNodes.delete(id);
    }
  }

  spawnResourceNode(type: ResourceType, pos: { x: number, y: number, z: number }) {
    const id = Math.random().toString(36).substr(2, 9);
    const amount = 100;

    let color = 0x8b4513; // Wood
    let size = 1;

    if (type === ResourceType.STONE) {
      color = 0x808080;
      size = 0.8;
    } else if (type === ResourceType.METAL) {
      color = 0x4682b4;
      size = 0.7;
    }

    const shape = new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2));
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(shape);
    body.position.set(pos.x, size / 2, pos.z);
    this.world.addBody(body);

    const geo = type === ResourceType.WOOD ? new THREE.CylinderGeometry(0.2, 0.2, 2) : new THREE.DodecahedronGeometry(size);
    const mat = new THREE.MeshStandardMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, type === ResourceType.WOOD ? 1 : size / 2, pos.z);
    this.scene.add(mesh);

    this.resourceNodes.set(id, { 
      body, 
      mesh, 
      data: { id, type, position: pos, amount } 
    });
  }

  addBuilding(pos: { x: number, y: number, z: number }, type: string = 'block') {
    const shape = new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5));
    const body = new CANNON.Body({ mass: 0 });
    body.addShape(shape);
    body.position.set(pos.x, pos.y, pos.z);
    this.world.addBody(body);

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ 
      color: type === 'base' ? 0x2d2d2d : 0x4a4a4a,
      roughness: 0.8
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(body.position as any);
    this.scene.add(mesh);
    return { body, mesh };
  }

  generateWorld() {
    // Simple procedural city/port simulation
    for (let i = 0; i < 50; i++) {
      const x = (Math.random() - 0.5) * 200;
      const z = (Math.random() - 0.5) * 200;
      const h = Math.random() * 10 + 2;
      
      const shape = new CANNON.Box(new CANNON.Vec3(2, h / 2, 2));
      const body = new CANNON.Body({ mass: 0 });
      body.addShape(shape);
      body.position.set(x, h / 2, z);
      this.world.addBody(body);

      const geo = new THREE.BoxGeometry(4, h, 4);
      const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(body.position as any);
      this.scene.add(mesh);
    }

    // Spawn resources
    for (let i = 0; i < 30; i++) {
      const x = (Math.random() - 0.5) * 150;
      const z = (Math.random() - 0.5) * 150;
      const types = [ResourceType.WOOD, ResourceType.STONE, ResourceType.METAL];
      const type = types[Math.floor(Math.random() * types.length)];
      this.spawnResourceNode(type, { x, y: 0, z });
    }
  }

  animate = () => {
    if (this.disposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);

    this.world.step(1 / 60);

    // Movement
    const speed = 0.1;
    if (this.keys['KeyW']) this.playerBody.position.z -= speed;
    if (this.keys['KeyS']) this.playerBody.position.z += speed;
    if (this.keys['KeyA']) this.playerBody.position.x -= speed;
    if (this.keys['KeyD']) this.playerBody.position.x += speed;

    // Joystick movement
    this.playerBody.position.x += this.joystickVector.x * speed;
    this.playerBody.position.z += this.joystickVector.y * speed;

    this.playerMesh.position.copy(this.playerBody.position as any);
    this.playerMesh.quaternion.copy(this.playerBody.quaternion as any);

    this.camera.position.set(
      this.playerMesh.position.x,
      this.playerMesh.position.y + 5,
      this.playerMesh.position.z + 10
    );
    this.camera.lookAt(this.playerMesh.position);

    this.renderer.render(this.scene, this.camera);

    if (this.onMove) {
      const now = performance.now();
      const px = this.playerBody.position.x;
      const py = this.playerBody.position.y;
      const pz = this.playerBody.position.z;
      const moved =
        Number.isNaN(this.lastEmittedPos.x) ||
        Math.hypot(px - this.lastEmittedPos.x, py - this.lastEmittedPos.y, pz - this.lastEmittedPos.z) > 0.001;
      if (moved && now - this.lastMoveEmitMs >= 50) {
        this.lastMoveEmitMs = now;
        this.lastEmittedPos = { x: px, y: py, z: pz };
        this.onMove({ x: px, y: py, z: pz }, { x: 0, y: 0, z: 0 });
      }
    }
  }

  reconcilePosition(pos: { x: number, y: number, z: number }) {
    this.playerBody.position.set(pos.x, pos.y, pos.z);
    this.playerBody.velocity.set(0, 0, 0);
    this.playerMesh.position.set(pos.x, pos.y, pos.z);
    this.lastEmittedPos = { x: pos.x, y: pos.y, z: pos.z };
  }

  dispose() {
    this.disposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  handleJoystick(vector: { x: number, y: number }) {
    this.joystickVector = vector;
  }

  updateOtherPlayer(id: string, data: any) {
    let other = this.scene.getObjectByName(id);
    if (!other) {
      const geo = new THREE.BoxGeometry(1, 2, 1);
      const mat = new THREE.MeshStandardMaterial({ color: 0x0000ff });
      other = new THREE.Mesh(geo, mat);
      other.name = id;
      this.scene.add(other);
    }
    other.position.set(data.position.x, data.position.y, data.position.z);
  }

  removeOtherPlayer(id: string) {
    const other = this.scene.getObjectByName(id);
    if (other) this.scene.remove(other);
  }
}
