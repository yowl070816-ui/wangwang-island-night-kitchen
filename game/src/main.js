// Wangwang Island Night Kitchen: wires every module together and runs the evening.

const MODES = { TITLE: 'title', PLAY: 'play', PAUSE: 'pause', MAP: 'map', CARD: 'card', COOK: 'cook', FINALE: 'finale', ENDING: 'ending' };
const FINALE_SECONDS = 11;

class NightKitchenGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.sky = new Sky();
    this.dayCycle = new DayCycle(this.scene, this.sky);
    this.island = new Island(this.scene, this.sky);
    this.post = new PostPipeline(this.renderer);
    this.audio = new Soundscape();
    this.input = new Input(canvas);
    this.puffs = new PuffPool();
    this.scene.add(this.puffs.points);
    const { collision } = this.island;
    this.cart = new FoodCart(this.scene, collision, this.puffs, this.audio);
    this.player = new Player(this.scene, collision, this.puffs, this.audio);
    this.camera = new ChaseCamera(collision);
    this.badges = new BadgeHunt(this.scene, collision, this.island.material);
    this.navigator = new Navigator(this.scene, collision);
    this.skyLanterns = new SkyLanterns(this.scene);
    this.quests = new QuestDirector({ scene: this.scene, collision, material: this.island.material, navigator: this.navigator, cart: this.cart, events: this.createQuestEvents() });
    LANDMARKS.forEach((landmark) => { landmark.baseY = collision.surfaceAt(landmark.x, landmark.z); });
    this.chart = new IslandChart(this.island.terrain);
    this.hud = new Hud(this.chart);
    this.worldMap = new WorldMap(byId('map-screen'), this.chart);
    this.kitchen = new CookingStation(byId('kitchen'), (name) => this.audio.play(name));
    this.screens = new Screens();
    this.saves = new SaveGame();
    this.quality = new QualityGovernor(() => this.resize());
    this.mode = MODES.TITLE;
    this.driving = false;
    this.time = 0;
    this.lastFrame = 0;
    this.finaleClock = 0;
    this.bindMenus();
    this.placeEveryone();
    this.screens.showTitle(this.saves.load() !== null);
    addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame((now) => this.frame(now));
  }

  createQuestEvents() {
    return {
      onOffer: (order) => {
        this.audio.play('bell');
        this.enter(MODES.CARD);
        this.screens.showOrder(order, () => {
          this.quests.acceptOrder();
          this.enter(MODES.PLAY);
        });
      },
      onCook: (order) => {
        this.enter(MODES.COOK);
        this.kitchen.open(order, (score) => {
          this.quests.finishCooking(score);
          this.enter(MODES.PLAY);
          this.hud.toast('Hot and ready! Follow the golden chevrons.', 'good');
        });
      },
      onGather: (spot, label, count) => {
        this.audio.play('pickup');
        this.puffs.emit(this.player.position, { color: '#fff2a8', count: 12, size: 0.32, lift: 3, spread: 1.4 });
        this.hud.toast(`${label} · ${count} of ${this.quests.order.pickups.length}`);
      },
      onStage: (stage) => {
        if (stage === STAGES.COOK) this.hud.toast('Basket full! Back to the cart to cook.', 'good');
      },
      onDelivered: (review, isFinale) => {
        this.audio.play('coins');
        this.audio.play('bark');
        this.player.cheer(this.time);
        this.puffs.emit(this.player.position, { color: '#ffd24d', count: 24, size: 0.4, lift: 4.5, spread: 2.4 });
        this.save();
        this.enter(MODES.CARD);
        this.screens.showReview(review, () => (isFinale ? this.startFinale() : this.enter(MODES.PLAY)));
      },
    };
  }

  bindMenus() {
    const begin = () => {
      this.audio.start();
      this.screens.hideTitle();
      this.hud.setVisible(true);
      this.enter(MODES.PLAY);
      this.input.capturePointer();
    };
    this.screens.bindMenu({
      onStart: () => {
        this.saves.clear();
        begin();
        this.hud.toast('Your cart bell is ringing. Walk up and press E.', 'good');
      },
      onContinue: () => {
        this.restore(this.saves.load());
        begin();
      },
      onResume: () => {
        this.enter(MODES.PLAY);
        this.input.capturePointer();
      },
      onRestart: () => {
        this.saves.clear();
        location.reload();
      },
      onMute: () => this.toggleMute(),
      onRoam: () => {
        this.screens.hideEnding();
        this.hud.setVisible(true);
        this.camera.snapBehind(this.player.position, this.player.yaw);
        this.enter(MODES.PLAY);
        this.input.capturePointer();
      },
    });
    this.input.onPointerReleased = () => {
      if (this.mode === MODES.PLAY) this.enter(MODES.PAUSE);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === MODES.PLAY) this.enter(MODES.PAUSE);
    });
  }

  placeEveryone() {
    this.cart.placeAt(START_POSE.cartX, START_POSE.cartZ, START_POSE.cartYaw);
    this.player.placeAt(START_POSE.playerX, START_POSE.playerZ, START_POSE.playerYaw);
    this.camera.snapBehind(this.player.position, START_POSE.playerYaw);
    this.quests.begin();
  }

  restore(data) {
    this.quests.restore(data);
    this.badges.restore(data.badges);
    this.cart.boostCapacity = this.badges.boostCapacity;
    this.dayCycle.time = data.evening;
    this.cart.placeAt(data.cart.x, data.cart.z, data.cart.yaw);
    const door = this.cart.offset(2.4, 0);
    this.player.placeAt(door.x, door.z, data.cart.yaw);
    this.camera.snapBehind(this.player.position, data.cart.yaw);
    if (this.quests.isFinished) this.island.lighthouse.ignite();
  }

  save() {
    const { x, z } = this.cart.position;
    this.saves.store({
      index: this.quests.index, stage: this.quests.stage, coins: this.quests.coins, reviews: this.quests.reviews,
      badges: [...this.badges.found], evening: this.dayCycle.time, cart: { x, z, yaw: this.cart.yaw },
    });
  }

  enter(mode) {
    this.mode = mode;
    this.screens.setPaused(mode === MODES.PAUSE);
    this.worldMap.toggle(mode === MODES.MAP);
    this.input.pressed.clear();
    if (mode === MODES.PAUSE || mode === MODES.ENDING) this.input.releasePointer();
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.isMuted);
    this.screens.setMuteLabel(this.audio.isMuted);
  }

  get traveller() {
    return this.driving ? this.cart.position : this.player.position;
  }

  resize() {
    const scale = Math.min(devicePixelRatio, 1.5) * this.quality.scale;
    const width = Math.max(2, Math.round(innerWidth * scale));
    const height = Math.max(2, Math.round(innerHeight * scale));
    this.renderer.setSize(width, height, false);
    this.post.resize(width, height);
    this.island.ocean.resize(width, height);
    this.camera.lens.aspect = innerWidth / innerHeight;
    this.camera.lens.updateProjectionMatrix();
    this.viewportHeight = height;
  }

  frame(now) {
    requestAnimationFrame((next) => this.frame(next));
    const elapsed = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(elapsed, 0.05);
    this.quality.measure(elapsed);
    this.time += dt;
    ISLAND_UNIFORMS.uTime.value = this.time;
    this.handleGlobalKeys();
    this.updateMode(dt);
    this.updateWorld(dt);
    this.input.endFrame();
    this.draw();
  }

  handleGlobalKeys() {
    const { input } = this;
    if (input.wasPressed('mute')) this.toggleMute();
    if (input.wasPressed('pause')) {
      if (this.mode === MODES.PLAY) this.enter(MODES.PAUSE);
      else if (this.mode === MODES.PAUSE || this.mode === MODES.MAP) this.enter(MODES.PLAY);
    } else if (input.wasPressed('map')) {
      if (this.mode === MODES.PLAY) this.enter(MODES.MAP);
      else if (this.mode === MODES.MAP) this.enter(MODES.PLAY);
    } else if (input.wasPressed('interact') && this.mode === MODES.CARD) {
      this.screens.closeCard();
      input.pressed.clear();
    }
  }

  updateMode(dt) {
    const look = this.input.takeLook();
    if (this.mode === MODES.TITLE) this.updateTitle();
    else if (this.mode === MODES.FINALE) this.updateFinale(dt);
    else if (this.mode === MODES.ENDING) this.camera.orbit(SUMMIT, 150, 128, this.time * 0.05, 84);
    if (this.mode === MODES.COOK) this.kitchen.update(this.time, dt, this.input);
    if (this.mode === MODES.PLAY) this.updatePlay(look, dt);
    else if (this.mode !== MODES.PAUSE && this.mode !== MODES.MAP) this.restEveryone(dt);
    if (this.mode === MODES.MAP) this.worldMap.draw(this.time, this.describeMap());
  }

  updateTitle() {
    this.camera.orbit({ x: -20, z: 30 }, 330, 96, -0.5 + this.time * 0.022, 34);
  }

  updatePlay(look, dt) {
    const { input, player, cart, camera } = this;
    if (this.driving) this.driveCart(dt);
    else {
      player.walk(input, camera.yaw, cart, this.time, dt);
      cart.idle(this.time, dt);
    }
    this.island.props.update(dt, { cart, pup: player, onFoot: !this.driving, audio: this.audio });
    camera.shake = Math.max(camera.shake, this.driving ? cart.jolt : 0);
    cart.jolt = 0;
    const heading = this.driving ? cart.yaw : player.yaw;
    camera.follow(this.traveller, { look, driving: this.driving, heading, speed: this.driving ? cart.speed : 0 }, dt);
    this.offerInteraction();
    if (this.mode !== MODES.PLAY) return;
    if (input.wasPressed('rescue')) this.rescue();
    if (input.wasPressed('horn')) this.audio.play(this.driving ? 'horn' : 'bark');
    const badge = this.badges.update(this.time, this.traveller);
    if (badge) this.celebrateBadge(badge);
    this.quests.update(this.time, dt, this.traveller);
    this.dayCycle.advance(dt, this.quests.eveningFloor);
    this.navigator.setGoal(this.quests.chooseGoal(this.traveller, this.driving), this.driving);
    this.navigator.update(this.traveller, dt);
  }

  driveCart(dt) {
    const { input, cart, player } = this;
    cart.drive({ throttle: input.axis('back', 'forward'), steer: input.axis('right', 'left'), brake: input.isHeld('jump'), boost: input.isHeld('boost') }, this.time, dt);
    player.ride(cart, this.time, dt);
    if (cart.stuckSeconds > 2.5) this.hud.showPrompt('R', 'Stuck? Hop back to the road');
  }

  restEveryone(dt) {
    this.cart.idle(this.time, dt);
    if (this.driving) this.player.ride(this.cart, this.time, dt);
    else this.player.stand(this.time, dt);
    this.quests.update(this.time, 0, this.traveller);
  }

  offerInteraction() {
    const { cart, player, input, quests } = this;
    const task = quests.findInteraction(this.traveller, this.driving);
    const canMount = !this.driving && Math.hypot(player.position.x - cart.position.x, player.position.z - cart.position.z) < 4.4;
    const ride = this.driving ? { label: 'Hop off', act: () => this.dismount() } : canMount ? { label: 'Drive the cart', act: () => this.mount() } : null;
    const choice = task ?? (this.driving && Math.abs(cart.speed) > 1.5 ? null : ride);
    if (cart.stuckSeconds <= 2.5 || !this.driving) this.hud.showPrompt('E', choice ? choice.label : '');
    const pressed = input.wasPressed('interact');
    if (pressed && (choice ?? ride)) (choice ?? ride).act();
  }

  mount() {
    this.driving = true;
    this.camera.idleLook = 9;
    this.audio.play('bell');
  }

  dismount() {
    this.driving = false;
    const step = this.chooseLanding();
    this.player.placeAt(step.x, step.z, this.cart.yaw);
    this.player.position.y = step.ground;
    this.save();
  }

  /** The spot around the cart that is most level with it, so nobody steps off a pier into the sea. */
  chooseLanding() {
    const { collision } = this.island;
    const spots = [[1.75, 0.2], [-1.75, 0.2], [0, 3], [0, -3]].map(([localX, localZ]) => {
      const { x, y, z } = this.cart.offset(localX, localZ);
      const push = collision.pushOut({ x, z }, PLAYER_RADIUS, y);
      const ground = collision.surfaceAt(x, z, y);
      return { x, z, ground, drop: Math.abs(ground - y) + Math.hypot(push.x, push.z) * 3 };
    });
    return spots.reduce((best, spot) => (spot.drop < best.drop - 0.3 ? spot : best));
  }

  rescue() {
    this.cart.rescue();
    if (!this.driving) {
      const door = this.cart.offset(2.2, 0);
      this.player.placeAt(door.x, door.z, this.cart.yaw);
    }
    this.camera.snapBehind(this.traveller, this.cart.yaw);
    this.audio.play('bell');
    this.hud.toast('Dusted off and back on the road.');
  }

  celebrateBadge(badge) {
    this.cart.boostCapacity = this.badges.boostCapacity;
    this.audio.play('badge');
    this.puffs.emit(this.traveller, { color: '#ffe38a', count: 20, size: 0.4, lift: 4, spread: 1.8 });
    this.hud.toast(`Bone badge ${this.badges.found.size} of ${BADGE_SPOTS.length}, found ${badge.hint}. Bigger steam boost!`, 'gold');
    this.save();
  }

  startFinale() {
    this.finaleClock = 0;
    this.enter(MODES.FINALE);
    this.hud.setVisible(false);
    this.navigator.setGoal(null);
    this.navigator.update(this.traveller, 0);
  }

  /** The lamp wakes, the beam sweeps out and a hundred paper lanterns rise from the towns. */
  updateFinale(dt) {
    this.finaleClock += dt;
    this.dayCycle.advance(dt, 1);
    if (this.finaleClock > 1.6 && !this.island.lighthouse.lit) {
      this.island.lighthouse.ignite();
      this.skyLanterns.release(this.time);
      this.audio.play('lighthouse');
    }
    const t = smoothstep(0, FINALE_SECONDS, this.finaleClock);
    this.camera.orbit(SUMMIT, lerp(46, 150, t), lerp(84, 128, t), 0.45 + this.finaleClock * 0.05, lerp(102, 84, t));
    if (this.finaleClock < FINALE_SECONDS) return;
    this.enter(MODES.ENDING);
    this.screens.showEnding({ coins: this.quests.coins, reviews: this.quests.reviews, badgesFound: this.badges.found.size });
  }

  describeMap() {
    const { quests, navigator, badges } = this;
    const pickups = quests.stage === STAGES.GATHER ? quests.remainingPickups() : [];
    const unfound = badges.badges.find((badge) => !badges.found.has(badge.index));
    this.worldMap.describe({
      dish: quests.isFinished ? 'Free roam' : quests.order.dish, objective: quests.describeObjective(),
      distance: navigator.goal ? navigator.distance : 0, badgesFound: badges.found.size, hint: unfound ? unfound.hint : '',
    });
    return this.describeTravel(pickups);
  }

  describeTravel(pickups = []) {
    return {
      traveller: this.traveller, yaw: this.driving ? this.cart.yaw : this.player.yaw, cart: this.cart.position,
      driving: this.driving, route: this.navigator.points, goal: this.navigator.goal, pickups,
    };
  }

  updateWorld(dt) {
    const isAerial = this.mode === MODES.TITLE || this.mode === MODES.FINALE || this.mode === MODES.ENDING;
    const lens = this.camera.lens;
    const altitude = lens.position.y - this.island.terrain.heightAt(lens.position.x, lens.position.z);
    const onLookout = Math.hypot(lens.position.x - LOOKOUT.x, lens.position.z - LOOKOUT.z) < 16;
    const reach = isAerial || altitude > 40 ? 300 : onLookout ? 190 : 62;
    const focus = isAerial ? NightKitchenGame.islandCenter : onLookout ? NightKitchenGame.southSlope : this.traveller;
    this.dayCycle.apply(focus, reach);
    this.puffs.update(dt);
    this.skyLanterns.update(this.time);
    ISLAND_UNIFORMS.uParting.value.set(this.traveller.x, this.traveller.y, this.traveller.z, this.driving ? 2.3 : 0.95);
    const movers = [{ position: this.cart.position, room: 4.6 }, { position: this.player.position, room: 1.7 }];
    this.island.update(this.time, dt, { camera: lens, focus: this.traveller, movers, dayCycle: this.dayCycle, viewportHeight: this.viewportHeight });
    this.audio.update({
      height: this.traveller.y, driving: this.driving, speed: Math.abs(this.cart.speed), throttle: Math.abs(this.input.axis('back', 'forward')),
      night: ISLAND_UNIFORMS.uNight.value, isPlaying: this.mode === MODES.PLAY,
    });
    this.post.fade = damp(this.post.fade, 1, 1.6, dt);
  }

  draw() {
    const lens = this.camera.lens;
    lens.updateMatrixWorld();
    if (!this.hud.root.hidden) {
      this.hud.updateTicket(this.quests);
      this.hud.updatePurse(this.quests, this.badges, this.dayCycle);
      this.hud.updateGauge(this.cart, this.driving);
      this.hud.updateTags(lens, this.traveller, this.mode !== MODES.PLAY);
      this.hud.miniMap.draw(this.describeTravel());
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.island.ocean.mirrorEnabled = this.quality.allowsMirror;
    this.island.ocean.renderMirror(this.renderer, this.scene, lens);
    this.post.render(this.scene, lens, this.dayCycle);
  }
}

NightKitchenGame.islandCenter = new THREE.Vector3(0, 10, 0);
NightKitchenGame.southSlope = new THREE.Vector3(-10, 20, 55);

const game = new NightKitchenGame(byId('game'));
