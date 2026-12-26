// Runs each order through its stages: take it, gather, cook at the cart, deliver hot, get reviewed.

const STAGES = { OFFER: 'offer', GATHER: 'gather', COOK: 'cook', DELIVER: 'deliver', FREE: 'free' };
const DELIVERY_PACE = 7.6;
const DELIVERY_GRACE = 32;
const LATE_WINDOW = 70;

function createPickupMesh(color, material) {
  const bundle = new MeshBuilder();
  bundle.tube(0.52, 0.36, 0.42, '#d9a05b', { y: 0.2, sides: 10 });
  bundle.torus(0.5, 0.06, '#a8683c', { y: 0.4, rx: Math.PI / 2 });
  for (let piece = 0; piece < 5; piece += 1) bundle.pebble(0.22, 0.24, 0.22, color, { x: Math.cos(piece * 1.26) * 0.24, y: 0.52, z: Math.sin(piece * 1.26) * 0.24, glow: 0.01 });
  bundle.pebble(0.22, 0.28, 0.22, color, { y: 0.68, glow: 0.01 });
  return bundle.toMesh(material);
}

class QuestDirector {
  constructor({ scene, collision, material, navigator, cart, events }) {
    Object.assign(this, { scene, collision, navigator, cart, events });
    this.index = 0;
    this.stage = STAGES.OFFER;
    this.gathered = new Set();
    this.coins = 0;
    this.reviews = [];
    this.cookScore = 0;
    this.timeLimit = 0;
    this.timeLeft = 0;
    this.goalBeacon = new Beacon(scene, '#ffc94d');
    this.pickupBeacons = [0, 1, 2].map(() => new Beacon(scene, '#7dffd0', { height: 20, radius: 0.9 }));
    this.customerMeshes = ORDERS.map((order) => this.placeCustomer(order.customer));
    this.pickups = ORDERS.map((order) => order.pickups.map((spot) => {
      const mesh = createPickupMesh(order.ingredientColor, material);
      mesh.position.set(spot.x, this.collision.surfaceAt(spot.x, spot.z), spot.z);
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    }));
  }

  placeCustomer(customer) {
    const mesh = new THREE.Mesh(createVillagerGeometry(customer.species, customer.coat, customer.hat), QuestDirector.customerMaterial);
    mesh.scale.setScalar(1.35);
    mesh.position.set(customer.x, this.collision.surfaceAt(customer.x, customer.z), customer.z);
    mesh.userData.groundY = mesh.position.y;
    mesh.rotation.y = customer.yaw;
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.collision.addPost(customer.x, customer.z, 0.55, mesh.position.y + 2, { seeThrough: true });
    return mesh;
  }

  get order() {
    return ORDERS[Math.min(this.index, ORDERS.length - 1)];
  }

  get isFinished() {
    return this.stage === STAGES.FREE;
  }

  /** How late in the evening the sky must at least be, so the story ends at night. */
  get eveningFloor() {
    return this.isFinished ? 1 : [0, 0.22, 0.44, 0.64, 0.84][this.index];
  }

  restore({ index, coins, reviews, stage }) {
    this.index = index;
    this.coins = coins;
    this.reviews = reviews;
    this.stage = stage === STAGES.FREE ? STAGES.FREE : STAGES.OFFER;
    this.syncMarkers();
  }

  begin() {
    this.syncMarkers();
  }

  setStage(stage) {
    this.stage = stage;
    this.syncMarkers();
    this.events.onStage(stage, this.order);
  }

  acceptOrder() {
    this.gathered.clear();
    this.setStage(STAGES.GATHER);
  }

  gather(index) {
    this.gathered.add(index);
    const spot = this.order.pickups[index];
    this.events.onGather(spot, spot.label ?? this.order.ingredient, this.gathered.size);
    if (this.gathered.size === this.order.pickups.length) this.setStage(STAGES.COOK);
    else this.syncMarkers();
  }

  finishCooking(score) {
    this.cookScore = score;
    const { customer } = this.order;
    const route = this.navigator.plan(this.cart.position, customer);
    this.timeLimit = Math.round(DELIVERY_GRACE + RoadNetwork.routeLength(route) / DELIVERY_PACE);
    this.timeLeft = this.timeLimit;
    this.setStage(STAGES.DELIVER);
  }

  deliver() {
    const freshness = this.timeLeft >= 0 ? 1 : clamp(1 + this.timeLeft / LATE_WINDOW, 0, 1);
    const stars = clamp(Math.round(1 + this.cookScore * 2 + freshness * 2), 1, 5);
    const coins = 15 + stars * 9 + Math.max(0, Math.round(this.timeLeft / 4));
    const { order } = this;
    const praise = order.praise[stars >= 5 ? 0 : stars >= 3 ? 1 : 2];
    this.coins += coins;
    const review = { dish: order.dish, customer: order.customer.name, stars, coins, praise };
    this.reviews.push(review);
    const isFinale = this.index === ORDERS.length - 1;
    if (isFinale) this.stage = STAGES.FREE;
    else {
      this.index += 1;
      this.stage = STAGES.OFFER;
    }
    this.syncMarkers();
    this.events.onDelivered(review, isFinale);
  }

  remainingPickups() {
    return this.order.pickups.map((spot, index) => ({ ...spot, index })).filter((spot) => !this.gathered.has(spot.index));
  }

  /** The next place to go, seen from where the traveller is; none when it is the cart already being driven. */
  chooseGoal(from, driving) {
    if (this.stage === STAGES.FREE) return null;
    if (this.stage === STAGES.GATHER) {
      const distance = (spot) => Math.hypot(spot.x - from.x, spot.z - from.z);
      return this.remainingPickups().reduce((best, spot) => (distance(spot) < distance(best) ? spot : best));
    }
    if (this.stage === STAGES.DELIVER) return this.order.customer;
    return driving ? null : { x: this.cart.position.x, z: this.cart.position.z };
  }

  syncMarkers() {
    const gathering = this.stage === STAGES.GATHER;
    this.pickups.forEach((meshes, orderIndex) => meshes.forEach((mesh, index) => {
      mesh.visible = gathering && orderIndex === this.index && !this.gathered.has(index);
    }));
    this.pickupBeacons.forEach((beacon, index) => {
      const mesh = this.pickups[Math.min(this.index, ORDERS.length - 1)][index];
      if (mesh.visible) beacon.showAt(mesh.position.x, mesh.position.y, mesh.position.z);
      else beacon.hide();
    });
    if (this.stage === STAGES.DELIVER) {
      const { position } = this.customerMeshes[this.index];
      this.goalBeacon.showAt(position.x, position.y, position.z);
    } else this.goalBeacon.hide();
    this.navigator.refresh = 0;
  }

  /** What E would do for someone on foot at this position. */
  findInteraction(position, driving) {
    const near = (x, z, reach) => Math.hypot(position.x - x, position.z - z) < reach;
    if (this.stage === STAGES.DELIVER) {
      const { customer } = this.order;
      if (near(customer.x, customer.z, driving ? 6 : 3.4)) return { label: `Serve ${customer.name}`, act: () => this.deliver() };
    }
    if (this.stage === STAGES.GATHER && !driving) {
      const spot = this.remainingPickups().find((candidate) => near(candidate.x, candidate.z, 2.3));
      if (spot) return { label: `Gather ${spot.label ?? this.order.ingredient}`, act: () => this.gather(spot.index) };
    }
    const atCart = driving ? Math.abs(this.cart.speed) < 1.2 : near(this.cart.position.x, this.cart.position.z, 4.4);
    if (atCart && this.stage === STAGES.OFFER) return { label: 'Take the next order', act: () => this.events.onOffer(this.order) };
    if (atCart && this.stage === STAGES.COOK) return { label: `Cook ${this.order.dish}`, act: () => this.events.onCook(this.order) };
    return null;
  }

  describeObjective() {
    const { order } = this;
    const placeName = (id) => landmarkById(id).name;
    if (this.stage === STAGES.OFFER) return 'Check the order bell at your cart';
    if (this.stage === STAGES.COOK) return 'Fire up the stove at your cart';
    if (this.stage === STAGES.DELIVER) return `Deliver to ${order.customer.name} · ${placeName(order.customer.place)}`;
    if (this.stage === STAGES.FREE) return 'The lamp is lit. Wander, collect, enjoy the night.';
    const places = [...new Set(this.remainingPickups().map((spot) => placeName(spot.place ?? order.source)))];
    return `Gather ${order.ingredient} · ${places.join(', ')}`;
  }

  update(time, dt, traveller) {
    if (this.stage === STAGES.DELIVER) this.timeLeft -= dt;
    this.goalBeacon.update(time);
    this.pickupBeacons.forEach((beacon) => beacon.update(time));
    this.pickups.forEach((meshes) => meshes.forEach((mesh, index) => {
      if (mesh.visible) mesh.rotation.y = time * 0.8 + index;
    }));
    this.customerMeshes.forEach((mesh, index) => {
      const waiting = index === this.index && this.stage === STAGES.DELIVER;
      const { customer } = ORDERS[index];
      const hop = waiting ? Math.abs(Math.sin(time * 5)) * 0.28 : 0;
      mesh.position.y = mesh.userData.groundY + hop;
      const distance = Math.hypot(traveller.x - customer.x, traveller.z - customer.z);
      const facing = distance < 14 ? Math.atan2(traveller.x - customer.x, traveller.z - customer.z) : customer.yaw;
      mesh.rotation.y += angleDelta(mesh.rotation.y, facing) * Math.min(1, dt * 4);
      mesh.rotation.z = Math.sin(time * 1.7 + index) * 0.03;
    });
  }
}

QuestDirector.customerMaterial = createToonMaterial({ rim: 0.35 });
