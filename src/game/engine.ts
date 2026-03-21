import * as THREE from 'three';
import * as CANNON from 'cannon-es';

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

  constructor(container: HTMLElement, onMove: any) {
    this.onMove = onMove;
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
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.render(this.scene, this.camera);
    });
    resizeObserver.observe(container);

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

    window.addEventListener('keydown', (e) => this.keys[e.code] = true);
    window.addEventListener('keyup', (e) => this.keys[e.code] = false);

    this.animate();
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
  }

  animate = () => {
    requestAnimationFrame(this.animate);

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
      this.onMove(
        { x: this.playerBody.position.x, y: this.playerBody.position.y, z: this.playerBody.position.z },
        { x: 0, y: 0, z: 0 }
      );
    }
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
