/*
 * Friend Town 3D – invite cube friends onto a grass board and count them.
 *   Level 1  Invite friends   put out exactly the number asked for, then press Ready
 *   Level 2  Count friends    tap friends to number them, then pick the answer
 *   Level 3  Come and go      more come, some go home, make 10, who is hiding in the house?
 *   My Town                   every 10 friends build something new, from a house (10) to a castle (100),
 *                             and friends ask for things: playmates, a partner each, one snack each
 * Each finished round lets one more kind of friend visit. The friends themselves are in pals.js.
 */
(() => {
  "use strict";

  const NB = window.NB;
  const THREE_URL = new URL("vendor/three.module.min.js", document.baseURI).href;
  const ROUND = { 1: 5, 2: 6, 3: 6 };
  const FREE = 4;
  const GRID = 12; // cells 0–11; smaller lands use the middle, so growing never moves a friend
  const MAX_FRIENDS = 100;
  const MILESTONES = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const SCALE = 1.3;
  const STREET = 1.8; // how deep one row of buildings behind the grass is
  const HILL = 1.5; // the second row stands higher, so it can be seen
  const PLOTS = { 6: { inRow: 2, rows: 1 }, 8: { inRow: 5, rows: 1 }, 10: { inRow: 5, rows: 2 }, 12: { inRow: 5, rows: 2 } }; // places for buildings on each size of land
  const WISHES_FOR_STAR = 5;
  const LABEL_COLORS = ["#FF8A3D", "#3399FF", "#00A85F", "#FF4FB8", "#8A3FFC", "#E59A00", "#FF4B4B"];
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  const $ = (id) => document.querySelector(`#town${id}`);
  const ui = {
    screen: $("Screen"), dots: $("Dots"), prompt: $("PromptText"), speak: $("Speak"), stage: $("Stage"), canvas: $("Canvas"),
    labels: $("Labels"), helper: $("Friend"), counter: $("Counter"), hint: $("Hint"), loading: $("Loading"),
    choices: $("Choices"), goal: $("Goal"), tray: $("Tray"), tools: $("Tools"), left: $("TurnLeft"), right: $("TurnRight"),
  };

  const state = {
    active: false, session: 0, level: 1, mode: "invite", index: 0, results: [], mistakes: 0, firstTry: 0, tries: 0,
    question: null, interactive: false, tool: "add", kind: "bunny", wish: null, friends: [], blocked: new Set(), size: 6, timers: [], helper: "biscuit", counting: false,
  };
  const START_TURN = 0.2;
  const view = { az: START_TURN, azTarget: START_TURN, el: 0.8, elTarget: 0.8, dist: 12, distTarget: 12 };

  let THREE = null;
  let three = null;
  let loading = null;
  let rafId = 0;
  let lastTime = 0;
  let pointer = null;
  let tweens = [];

  /* ------------------------------------------------------------------ saved town */

  const whole = (value, max) => Math.max(0, Math.min(max, Math.floor(Number(value) || 0)));

  function loadTown() {
    const raw = NB.progress.town && typeof NB.progress.town === "object" ? NB.progress.town : {};
    const taken = new Set();
    const items = (Array.isArray(raw.items) ? raw.items : [])
      .filter((f) => {
        const ok = f && Object.hasOwn(NB.pals.byId, f.k) && [f.x, f.z].every((v) => Number.isInteger(v) && v >= 0 && v < GRID) && !taken.has(`${f.x},${f.z}`);
        if (ok) taken.add(`${f.x},${f.z}`);
        return ok;
      })
      .slice(0, MAX_FRIENDS)
      .map(({ k, x, z }) => ({ k, x, z }));
    return { items, rounds: whole(raw.rounds, 1e6), best: whole(raw.best, MAX_FRIENDS), wishes: whole(raw.wishes, 1e6) };
  }

  const town = loadTown();
  NB.progress.town = town;

  const kindsOpen = () => NB.pals.LIST.slice(0, NB.pals.START + town.rounds);
  const animals = () => kindsOpen().filter((pal) => !pal.helper).map((pal) => pal.id);

  function saveTown() {
    town.items = state.friends.map(({ kind, x, z }) => ({ k: kind, x, z }));
    NB.saveProgress();
  }

  /* ------------------------------------------------------------------ helpers */

  function later(fn, ms) {
    const { session } = state;
    const id = window.setTimeout(() => {
      state.timers = state.timers.filter((t) => t !== id);
      if (state.active && state.session === session) fn();
    }, ms);
    state.timers.push(id);
  }

  const at = (cell) => cell - (GRID - 1) / 2;
  const bounds = (size) => [(GRID - size) / 2, (GRID + size) / 2 - 1];
  const friendsWord = (n) => `${n} ${n === 1 ? "friend" : "friends"}`;
  const friendAt = (x, z) => state.friends.find((f) => f.x === x && f.z === z);

  function tween(duration, step, done, delay = 0) {
    tweens.push({ start: performance.now() + delay, duration, step, done });
  }
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  const easeOutBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

  /* ------------------------------------------------------------------ three.js */

  function loadThree() {
    if (!loading) {
      loading = import(THREE_URL).then((module) => (THREE = module));
      loading.catch(() => (loading = null));
    }
    return loading;
  }

  function setupThree() {
    if (three) return;
    const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9fd39a, 1.8));
    const sun = new THREE.DirectionalLight(0xffffff, 2.1);
    sun.position.set(4, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
    sun.shadow.bias = -0.0015;
    const floor = new THREE.Group();
    const crowd = new THREE.Group();
    scene.add(sun, floor, crowd);
    three = {
      renderer, scene, floor, crowd,
      camera: new THREE.PerspectiveCamera(34, 1, 0.1, 120),
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
      hitGeometry: new THREE.BoxGeometry(0.86, 1, 0.86).translate(0, 0.5, 0),
      geometries: new Map(),
      ground: null,
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
    };
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(ui.stage);
    window.addEventListener("resize", resize);
  }

  function resize() {
    if (!three || !state.active) return;
    const { width, height } = ui.stage.getBoundingClientRect();
    if (width < 10 || height < 10) return;
    three.renderer.setSize(width, height, false);
    three.camera.aspect = width / height;
    three.camera.updateProjectionMatrix();
    fitCamera(true);
    if (!rafId) draw();
  }

  function fitCamera(now = false) {
    const { camera } = three;
    const street = state.mode === "free" ? (STREET * PLOTS[state.size].rows) / 2 : 0; // My Town has a street of buildings behind the grass
    view.back = street;
    const radius = (state.size / 2 + 0.35 + street * 0.6) * (camera.aspect < 1 ? 1.34 : 1.18);
    const vertical = (camera.fov * Math.PI) / 180;
    const across = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    view.distTarget = radius / Math.sin(Math.min(vertical, across) / 2);
    if (now) view.dist = view.distTarget;
  }

  /** The usual view, or straight on and higher up so neat rows do not hide each other. */
  function lookFrom(rows = false) {
    const turns = Math.round(view.az / (Math.PI * 2)) * Math.PI * 2; // the short way round
    view.azTarget = turns + (rows ? 0 : START_TURN);
    view.elTarget = rows ? 1.08 : ui.stage.clientWidth < ui.stage.clientHeight ? 0.92 : 0.78;
  }

  function modelMesh(id) {
    if (!three.geometries.has(id)) three.geometries.set(id, NB.pals.geometry(THREE, NB.pals.boxes(id)));
    const mesh = new THREE.Mesh(three.geometries.get(id), three.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.scale.setScalar(SCALE);
    return mesh;
  }

  /** Empty a group, freeing only what is not shared. */
  function emptyGroup(group) {
    group.traverse((node) => {
      if (!node.isMesh || node.material === three.material) return;
      node.material.map?.dispose();
      node.material.dispose();
      node.geometry.dispose();
    });
    group.clear();
  }

  function emptyFloor() {
    emptyGroup(three.floor);
    three.ground = null;
    three.street = null;
  }

  /** The grass. `pad` marks the ten squares of a ten frame. */
  function makeLand(size, pad = []) {
    emptyFloor();
    state.size = size;
    const cell = 48;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = cell * size;
    const ctx = canvas.getContext("2d");
    const [min] = bounds(size);
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        const marked = pad.some((p) => p.x === x + min && p.z === z + min);
        ctx.fillStyle = marked ? "#FFF0A8" : (x + z) % 2 ? "#B6EBA6" : "#C9F3BB";
        ctx.fillRect(x * cell, z * cell, cell, cell);
        ctx.strokeStyle = marked ? "#E0A800" : "rgba(60, 140, 70, 0.25)";
        ctx.lineWidth = marked ? 4 : 2;
        ctx.strokeRect(x * cell + 2, z * cell + 2, cell - 4, cell - 4);
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = 0.002;
    grass.receiveShadow = true;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(size + 0.36, 0.34, size + 0.36), new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 }));
    soil.position.y = -0.175;
    three.floor.add(soil, grass);
    three.ground = grass;
    if (state.mode === "free") makeStreet();
    fitCamera();
  }

  /* The street in My Town: one building for every ten friends, and the place where the next one is going up. */

  const built = () => Math.floor(town.best / 10);

  function signMesh(text, color) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 72;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 72);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(6, 6, 116, 60);
    ctx.fillStyle = "#172033";
    ctx.font = "bold 56px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 39);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), new THREE.MeshBasicMaterial({ map }));
  }

  function makeStreet() {
    if (three.street) {
      emptyGroup(three.street);
      three.street.removeFromParent();
    }
    const street = new THREE.Group();
    const { size } = state;
    const { inRow, rows } = PLOTS[size];
    const slot = size / inRow;
    const scale = Math.min(1.75, slot / 1.16);
    for (let row = 0; row < rows; row += 1) {
      const height = 0.34 + row * HILL;
      const ground = new THREE.Mesh(
        new THREE.BoxGeometry(size + 0.36, height, STREET),
        new THREE.MeshStandardMaterial({ color: row ? 0x9bd88a : 0xf0dcb4, roughness: 0.9 })
      );
      ground.position.set(0, row * HILL - height / 2 - 0.002, -size / 2 - STREET * (row + 0.5));
      ground.castShadow = ground.receiveShadow = true;
      street.add(ground);
    }
    three.plots = NB.pals.BUILDINGS.slice(0, Math.min(inRow * rows, built() + 1)).map((building, i) => {
      const row = Math.floor(i / inRow);
      const mesh = modelMesh(building.id);
      mesh.scale.setScalar(scale);
      mesh.position.set(-size / 2 + slot * ((i % inRow) + 0.5), row * HILL, -size / 2 - STREET * (row + 0.5));
      mesh.userData.building = i;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const sign = signMesh((i + 1) * 10, LABEL_COLORS[i % LABEL_COLORS.length]);
      sign.rotation.x = -0.5;
      street.add(mesh, sign);
      const plot = { mesh, scale, sign, top: mesh.geometry.boundingBox.max.y };
      setHeight(plot, 1);
      return plot;
    });
    three.street = street;
    three.floor.add(street);
    riseSite(false);
  }

  /** How tall a building is right now (1 = finished); its number sign stays on the roof. */
  function setHeight({ mesh, scale, sign, top }, part) {
    mesh.scale.y = scale * part;
    sign.position.set(mesh.position.x, mesh.position.y + mesh.scale.y * top + 0.3, mesh.position.z + 0.1);
  }

  /** The next building gets a little taller with every friend. */
  function riseSite(animate = true) {
    const site = three.plots[built()];
    if (!site) return;
    const to = NB.clamp((state.friends.length - built() * 10) / 10, 0.05, 0.9);
    const from = site.mesh.scale.y / site.scale;
    if (!animate) setHeight(site, to);
    else tween(350, (t) => setHeight(site, from + (to - from) * easeInOut(t)));
  }

  function openBuilding(index) {
    makeStreet();
    const plot = three.plots[index];
    tween(900, (t) => setHeight(plot, 0.9 + 0.1 * t + Math.sin(t * Math.PI) * 0.4));
  }

  /** Tap a building to see the team of ten that built it. */
  function visitBuilding(index) {
    const { e, name } = NB.pals.BUILDINGS[index];
    if (index >= built()) {
      const left = (index + 1) * 10 - state.friends.length;
      NB.sfx.tap();
      NB.speak(`We are building ${NB.pals.a(name)}! ${left} more ${left === 1 ? "friend" : "friends"}!`);
      return;
    }
    const plot = three.plots[index];
    tween(500, (t) => setHeight(plot, 1 + Math.sin(t * Math.PI * 2) * 0.12 * (1 - t)));
    NB.sfx.pop();
    const team = state.friends.slice(index * 10, index * 10 + 10);
    if (team.length < 10) {
      NB.speak(`This is the ${name}!`);
      return;
    }
    clearLabels();
    team.forEach((friend) => {
      setLabel(friend, e, index);
      jump(friend, true);
    });
    NB.speak(`This is the ${name}! These 10 friends built it!`);
    later(() => !state.counting && team.forEach((friend) => friend.label?.textContent === e && clearLabel(friend)), 2800);
  }

  function addProp(id, x, z, scale) {
    const mesh = modelMesh(id);
    mesh.scale.setScalar(scale);
    mesh.position.set(x, 0, z);
    three.floor.add(mesh);
  }

  function clearScene() {
    tweens = [];
    state.friends = [];
    state.blocked.clear();
    state.counting = false;
    dropWish();
    ui.labels.innerHTML = "";
    three?.crowd.clear(); // friends only use shared geometry and material
  }

  /* ------------------------------------------------------------------ friends */

  function makeFriend(kind, x, z) {
    const group = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(modelMesh(kind));
    const hit = new THREE.Mesh(three.hitGeometry, three.material);
    hit.visible = false; // only there to be tapped
    group.add(inner, hit);
    group.position.set(at(x), 0, at(z));
    three.crowd.add(group);
    const friend = { kind, x, z, group, inner, hit, phase: Math.random() * 9, busy: 0, label: null, added: false };
    hit.userData.friend = friend;
    state.friends.push(friend);
    return friend;
  }

  function dropIn(friend, delay = 0) {
    friend.busy += 1;
    friend.group.scale.setScalar(0.001);
    tween(
      420,
      (t) => {
        friend.group.scale.setScalar(Math.max(0.001, easeOutBack(t)));
        friend.group.position.y = 1.5 * (1 - t) ** 2;
      },
      () => {
        friend.busy -= 1;
        friend.group.position.y = 0;
        friend.group.scale.setScalar(1);
      },
      delay
    );
  }

  /** Hop from a point on the board to the friend's own square. */
  function hopIn(friend, fromX, fromZ, delay = 0) {
    const toX = at(friend.x);
    const toZ = at(friend.z);
    friend.busy += 1;
    friend.group.scale.setScalar(0.001);
    tween(
      900,
      (t) => {
        const e = easeInOut(t);
        friend.group.scale.setScalar(Math.min(1, 0.3 + t * 3));
        friend.group.position.set(fromX + (toX - fromX) * e, Math.abs(Math.sin(t * Math.PI * 3)) * 0.5, fromZ + (toZ - fromZ) * e);
      },
      () => {
        friend.busy -= 1;
        friend.group.position.set(toX, 0, toZ);
        friend.group.scale.setScalar(1);
        NB.sfx.drop();
      },
      delay
    );
  }

  /** Wave goodbye and hop away. The friend stops counting at once. */
  function sendHome(friend, delay = 0) {
    state.friends = state.friends.filter((f) => f !== friend);
    friend.label?.remove();
    friend.busy += 1;
    const from = friend.group.position.clone();
    tween(
      650,
      (t) => {
        friend.group.position.set(from.x, Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.9, from.z);
        friend.inner.rotation.y = t * Math.PI * 3;
        friend.group.scale.setScalar(Math.max(0.001, 1 - t ** 3));
      },
      () => friend.group.removeFromParent(),
      delay
    );
    const spot = screenOf(friend);
    NB.floatText(spot.x, spot.y, "👋");
  }

  function jump(friend, big = false) {
    if (friend.busy) return;
    friend.busy += 1;
    tween(
      big ? 800 : 380,
      (t) => {
        friend.inner.position.y = Math.sin(t * Math.PI) * (big ? 1 : 0.45);
        friend.inner.rotation.y = big ? easeInOut(t) * Math.PI * 2 : 0;
      },
      () => {
        friend.busy -= 1;
        friend.inner.position.y = 0;
        friend.inner.rotation.y = 0;
      }
    );
  }

  /** Free squares, nearest the middle first. */
  function freeCells() {
    const [min, max] = bounds(state.size);
    const cells = [];
    for (let x = min; x <= max; x += 1) {
      for (let z = min; z <= max; z += 1) {
        if (!state.blocked.has(`${x},${z}`) && !friendAt(x, z)) cells.push({ x, z, far: Math.hypot(at(x), at(z)) });
      }
    }
    return cells.sort((a, b) => a.far - b.far);
  }

  /** Every other square, so nobody stands right in front of a friend. */
  function spreadCells(count) {
    const cells = freeCells();
    const spaced = cells.filter((c) => (c.x + c.z) % 2 === 0);
    return NB.shuffle(spaced.length >= count ? spaced : cells).slice(0, count);
  }

  function putOut(kinds, cells = spreadCells(kinds.length)) {
    return kinds.map((kind, i) => {
      const friend = makeFriend(kind, cells[i].x, cells[i].z);
      dropIn(friend, i * 60);
      return friend;
    });
  }

  /** A mixed list of kinds: mix(5, "cat", 3, "frog") */
  const mix = (...parts) => {
    const out = [];
    for (let i = 0; i < parts.length; i += 2) for (let n = 0; n < parts[i]; n += 1) out.push(parts[i + 1]);
    return NB.shuffle(out);
  };

  /* ------------------------------------------------------------------ number labels */

  function setLabel(friend, text, colorIndex = Number(text) - 1) {
    friend.label?.remove();
    const label = NB.el("div", `cube-label${state.friends.length > 20 ? " is-small" : ""}`, text);
    label.style.setProperty("--c", LABEL_COLORS[Math.max(0, colorIndex) % LABEL_COLORS.length]);
    friend.label = label;
    ui.labels.appendChild(label);
  }

  function clearLabel(friend) {
    friend.label?.remove();
    friend.label = null;
  }

  function clearLabels() {
    state.friends.forEach(clearLabel);
  }

  /** Reading order as seen from the front: back row first, left to right. */
  const inOrder = (list) => [...list].sort((a, b) => a.z - b.z || a.x - b.x);

  /** Count friends out loud, one at a time; more than 20 are counted in tens, then ones. */
  function countAlong(list, done) {
    clearLabels();
    const friends = inOrder(list);
    const tens = friends.length > 20 ? Math.floor(friends.length / 10) : 0;
    const steps = [];
    for (let i = 0; i < tens; i += 1) steps.push(friends.slice(i * 10, i * 10 + 10));
    friends.slice(tens * 10).forEach((friend) => steps.push([friend]));
    let total = 0;
    let time = 250;
    steps.forEach((group) => {
      later(() => {
        total += group.length;
        const last = group[group.length - 1];
        setLabel(last, total);
        group.forEach((friend) => jump(friend));
        NB.sfx.note(group.length > 1 ? total / 10 : total);
        NB.speak(total, { rate: 1.15 });
      }, time);
      time += group.length > 1 ? 950 : 560;
    });
    later(done, time + 250);
  }

  function screenOf(friend, height = 0.6) {
    const rect = ui.stage.getBoundingClientRect();
    const point = friend.group.position.clone();
    point.y += height;
    point.project(three.camera);
    return { x: rect.left + ((point.x + 1) / 2) * rect.width, y: rect.top + ((1 - point.y) / 2) * rect.height };
  }

  /* ------------------------------------------------------------------ screen parts */

  function renderDots() {
    ui.dots.innerHTML = "";
    if (state.mode === "free") return;
    for (let i = 0; i < ROUND[state.level]; i += 1) {
      const result = state.results[i];
      const dot = NB.el("span", "quiz-dot");
      if (result) dot.classList.add(result === "first" ? "is-gold" : "is-silver");
      else if (i === state.index) dot.classList.add("is-current");
      ui.dots.appendChild(dot);
    }
  }

  function setHelper(mood = "happy") {
    NB.setFriendMood(ui.helper, state.helper, mood);
  }

  function showCount() {
    const n = state.friends.length;
    ui.counter.hidden = false;
    ui.counter.innerHTML = `<b>${n}</b>`;
    ui.counter.style.setProperty("--c", NB.colorFor(Math.max(1, n)));
    ui.counter.classList.remove("is-bumping");
    void ui.counter.offsetWidth;
    ui.counter.classList.add("is-bumping");
  }

  function showHint(text, ms = 3200) {
    ui.hint.textContent = text;
    ui.hint.hidden = false;
    ui.hint.classList.remove("is-showing");
    void ui.hint.offsetWidth;
    ui.hint.classList.add("is-showing");
    later(() => {
      if (ui.hint.textContent === text) ui.hint.hidden = true;
    }, ms);
  }

  function ask(text, say) {
    ui.prompt.textContent = text;
    state.question.say = say;
    NB.speak(say);
  }

  function palButton(id, badge = null) {
    const pal = NB.pals.byId[id];
    const button = NB.el("button", `pal-button${id === state.kind ? " is-on" : ""}`);
    button.type = "button";
    button.dataset.pal = id;
    button.setAttribute("aria-label", `Invite ${pal.helper ? NB.pals.name(id) : `a ${pal.one}`}`);
    if (pal.helper) button.appendChild(NB.friendSvg(id));
    else button.textContent = pal.e;
    if (state.wish && state.wish.kind === id) button.classList.add("is-wanted");
    if (badge) button.appendChild(NB.el("span", "pal-badge", badge));
    return button;
  }

  function renderTray(kinds) {
    const scroll = ui.tray.scrollLeft;
    ui.tray.hidden = !kinds;
    ui.tray.innerHTML = "";
    if (!kinds) return;
    if (!kinds.includes(state.kind)) state.kind = kinds[0];
    const free = state.mode === "free";
    kinds.forEach((id) => ui.tray.appendChild(palButton(id, free ? state.friends.filter((f) => f.kind === id).length : null)));
    const locked = NB.pals.LIST.length - kinds.length;
    if (free && locked > 0) {
      const more = NB.el("button", "pal-button is-locked", "❓");
      more.type = "button";
      more.dataset.locked = String(locked);
      more.setAttribute("aria-label", `${locked} more kinds of friends to meet`);
      ui.tray.appendChild(more);
    }
    ui.tray.scrollLeft = scroll;
  }

  function toolButton(action, icon, text, className = "") {
    const button = NB.el("button", `tool-button ${className}`.trim());
    button.type = "button";
    button.dataset.tool = action;
    button.append(NB.el("span", "tool-icon", icon), NB.el("span", "tool-text", text));
    return button;
  }

  function renderTools(kind) {
    ui.tools.innerHTML = "";
    ui.tools.hidden = !kind;
    if (kind === "ready") ui.tools.appendChild(toolButton("ready", "✓", "Ready!", "is-ready"));
    if (kind === "free") {
      ui.tools.append(
        toolButton("add", "＋", "Add", state.tool === "add" ? "is-on" : ""),
        toolButton("bye", "👋", "Bye", state.tool === "bye" ? "is-on" : ""),
        toolButton("line", "▦", "Line up"),
        toolButton("count", "🔢", "Count")
      );
    }
  }

  function renderChoices(answer, max = 20, picture = "") {
    ui.choices.innerHTML = "";
    ui.choices.hidden = false;
    NB.makeChoices(answer, 3, { min: 1, max, spread: 2 }).forEach((value) => {
      const button = NB.el("button", "choice-button", value);
      button.type = "button";
      button.dataset.choice = String(value);
      if (picture) button.append(NB.el("span", "choice-food", picture));
      ui.choices.appendChild(button);
    });
  }

  function newQuestion(size) {
    clearScene();
    makeLand(size);
    lookFrom();
    state.tries = 0;
    state.interactive = false;
    state.question = {};
    state.helper = [...NB.PUPS, "pip"][state.index % 4];
    ui.counter.hidden = true;
    ui.hint.hidden = true;
    ui.choices.hidden = true;
    ui.goal.hidden = true;
    renderTray(null);
    renderTools(null);
    setHelper();
    renderDots();
  }

  function nextQuestion() {
    if (state.index >= ROUND[state.level]) finish();
    else if (state.level === 1) startInvite();
    else if (state.level === 2) startCount();
    else startComeAndGo();
  }

  /* ------------------------------------------------------------------ level 1: invite friends */

  function startInvite() {
    newQuestion(6);
    state.mode = "invite";
    [5, 6].forEach((x) => [5, 6].forEach((z) => state.blocked.add(`${x},${z}`)));
    addProp("cake", 0, 0, 1.25);
    const pool = NB.shuffle(animals());
    const name = NB.friendName(state.helper);
    const two = state.index === 2 || state.index === 3;
    if (two) {
      const [a, b] = pool;
      const top = state.index === 2 ? 3 : 5;
      const na = NB.randomInt(2, top);
      const nb = NB.randomInt(1, top);
      state.question = { want: { [a]: na, [b]: nb }, target: na + nb };
      state.kind = a;
      renderTray(NB.shuffle(pool.slice(0, 4)));
      const text = (n, id) => `${n} ${NB.pals.byId[id].e}`;
      ask(`Invite ${text(na, a)} and ${text(nb, b)}!`, `It's a party! Invite ${na} ${NB.pals.name(a, na)} and ${nb} ${NB.pals.name(b, nb)}!`);
    } else {
      const [low, high] = [[3, 5], [5, 7], null, null, [8, 10]][state.index];
      const target = NB.randomInt(low, high);
      state.question = { target };
      const guests = NB.shuffle([...NB.PUPS, "pip"].filter((id) => id !== state.helper)).slice(0, 1);
      state.kind = pool[0];
      renderTray([...pool.slice(0, 3), ...guests]);
      ask(`Invite ${target} friends to the party!`, `It's ${name}'s party! Invite ${target} friends. Press Ready when there are ${target}!`);
    }
    showCount();
    renderTools("ready");
    state.interactive = true;
    if (state.index === 0) later(() => showHint("Tap a friend to invite them"), 700);
    if (state.index === 1) later(() => showHint("Too many? Tap one to say bye"), 700);
  }

  function checkInvite() {
    const { want, target } = state.question;
    const n = state.friends.length;
    const wrong = want && Object.keys(want).find((id) => state.friends.filter((f) => f.kind === id).length !== want[id]);
    const extra = want && state.friends.some((f) => !want[f.kind]);
    if (n === target && !wrong && !extra) {
      solved(() => state.friends, state.mode === "ten" ? `${state.question.start} and ${10 - state.question.start} make 10!` : `${friendsWord(n)}! ${NB.pick(NB.PRAISE)}`);
      return;
    }
    state.tries += 1;
    state.mistakes += 1;
    NB.sfx.wrong();
    setHelper("think");
    clearLabels();
    // Number who is here, so the count can be checked.
    if (want && wrong) {
      const here = inOrder(state.friends.filter((f) => f.kind === wrong));
      here.forEach((friend, i) => setLabel(friend, i + 1));
      const more = here.length < want[wrong];
      NB.speak(`I see ${here.length} ${NB.pals.name(wrong, here.length)}. We need ${want[wrong]}! ${more ? "Invite more!" : "Tap one to wave bye!"}`);
    } else if (extra) {
      NB.speak("Somebody else came too! Tap them to wave bye.");
      state.friends.filter((f) => !want[f.kind]).forEach((f) => jump(f));
    } else {
      inOrder(state.friends).forEach((friend, i) => setLabel(friend, i + 1));
      NB.speak(`I see ${friendsWord(n)}. We need ${target}! ${n < target ? "Invite more!" : "Tap a friend to wave bye!"}`);
    }
  }

  /** Invite the chosen kind to a square (or to a good free one). */
  function invite(kind, cell = null) {
    if (state.friends.length >= (state.mode === "free" ? MAX_FRIENDS : 16)) {
      NB.sfx.boing();
      showHint(state.mode === "free" ? "100 friends! Your town is full!" : "That's a lot of friends!", 2000);
      return;
    }
    if (state.mode === "free" && !cell) grow(state.friends.length + 1);
    const free = freeCells();
    const pad = state.question?.pad?.find((p) => !friendAt(p.x, p.z));
    const spot = cell || pad || NB.pick(free.slice(0, state.mode === "free" ? 8 : 6));
    if (!spot) return;
    clearLabels();
    const friend = makeFriend(kind, spot.x, spot.z);
    friend.added = true;
    dropIn(friend);
    const n = state.friends.length;
    NB.sfx.note(((n - 1) % 10) + 1);
    showCount();
    if (state.mode === "free") afterFreeInvite(n);
    else if (state.question.want) {
      const same = state.friends.filter((f) => f.kind === kind).length;
      NB.speak(`${same} ${NB.pals.name(kind, same)}`, { rate: 1.1 });
    } else NB.speak(n, { rate: 1.1 });
  }

  function waveBye(friend) {
    clearLabels();
    sendHome(friend);
    NB.sfx.poof();
    showCount();
    const n = state.friends.length;
    NB.speak(n ? `Bye bye! ${n}` : "Bye bye!", { rate: 1.1 });
    if (state.mode === "free") {
      saveTown();
      renderTray(kindsOpen().map((pal) => pal.id));
      renderGoal();
      riseSite();
      checkWish(friend);
    }
  }

  /* ------------------------------------------------------------------ level 2: count friends */

  function startCount() {
    newQuestion(6);
    state.mode = "count";
    const [a, b, c] = NB.shuffle(animals());
    let only = null;
    switch (state.index) {
      case 0:
        putOut(mix(NB.randomInt(3, 6), a));
        break;
      case 1:
        putOut(mix(NB.randomInt(2, 4), a, NB.randomInt(3, 4), b));
        break;
      case 2:
        only = a;
        putOut(mix(NB.randomInt(2, 5), a, NB.randomInt(3, 4), b));
        break;
      case 3:
        putOut(mix(NB.randomInt(3, 4), a, NB.randomInt(2, 3), b, 3, c));
        break;
      case 4:
        only = b;
        putOut(mix(NB.randomInt(2, 4), a, NB.randomInt(4, 6), b, NB.randomInt(2, 3), c));
        break;
      default: {
        // Rows of five: a quick way to see 10 and some more.
        const n = NB.randomInt(11, 15);
        putOut(Array.from({ length: n }, (_, i) => [a, b, c][Math.floor(i / 5)]), rowsOf(5, n, 2));
        lookFrom(true);
      }
    }
    const list = () => state.friends.filter((f) => !only || f.kind === only);
    state.question = { answer: list().length, list, only };
    const rows = state.index === 5;
    ask(
      only ? `How many ${NB.pals.byId[only].e} ${NB.pals.name(only, 2)}?` : "How many friends?",
      only ? `How many ${NB.pals.name(only, 2)} can you see?` : rows ? "Look! They are in rows of 5. How many friends?" : "How many friends came to play?"
    );
    renderChoices(state.question.answer);
    state.interactive = true;
    if (state.index === 0) later(() => showHint("Tap each friend to count"), 900);
  }

  /** Squares for neat rows, back row first. gap 2 leaves an empty row between them. */
  function rowsOf(width, count, gap = 1) {
    const deep = (Math.ceil(count / width) - 1) * gap + 1;
    const left = Math.floor((GRID - width) / 2);
    const back = Math.floor((GRID - deep) / 2);
    return Array.from({ length: count }, (_, i) => ({ x: left + (i % width), z: back + Math.floor(i / width) * gap }));
  }

  /** Tapping friends one by one gives them numbers. */
  function markFriend(friend) {
    const { list } = state.question;
    if (!list().includes(friend)) {
      NB.sfx.boing();
      jump(friend);
      NB.speak(NB.pals.byId[friend.kind].helper ? `That's ${NB.pals.name(friend.kind)}!` : `That's ${NB.pals.a(NB.pals.name(friend.kind))}!`);
      return;
    }
    jump(friend);
    if (friend.label) {
      NB.sfx.tap();
      NB.speak(friend.label.textContent, { rate: 1.1 });
      return;
    }
    const n = list().filter((f) => f.label).length + 1;
    setLabel(friend, n);
    NB.sfx.note(n);
    NB.speak(n, { rate: 1.1 });
  }

  /* ------------------------------------------------------------------ level 3: come and go */

  function startComeAndGo() {
    newQuestion(6);
    const type = ["come", "go", "ten", "hide", NB.pick(["come", "go"]), NB.pick(["ten", "hide"])][state.index];
    const hard = state.index > 3 ? 1 : 0;
    const [a, b] = NB.shuffle(animals());
    const all = () => state.friends;
    state.mode = "count";
    if (type === "come" || type === "go") {
      const change = NB.randomInt(1 + hard, 3 + hard);
      const start = type === "come" ? NB.randomInt(3 + hard, 10 - change) : NB.randomInt(Math.max(4, change + 1) + hard, 10);
      putOut(mix(start, a));
      state.question = { answer: type === "come" ? start + change : start - change, list: all };
      const first = `${start} ${NB.pals.name(a, start)} are playing.`;
      ask(first, first);
      later(() => {
        if (type === "come") {
          const cells = spreadCells(change);
          cells.forEach((cell, i) => hopIn(makeFriend(b, cell.x, cell.z), 3.6, 2.6, i * 450));
          ui.prompt.textContent = `${start} and ${change} more. How many now?`;
          NB.speak(`${change} more ${change === 1 ? "friend comes" : "friends come"}!`);
        } else {
          NB.shuffle(state.friends).slice(0, change).forEach((friend, i) => later(() => sendHome(friend), i * 450));
          ui.prompt.textContent = `${start}, but ${change} went home. How many now?`;
          NB.speak(`${change} ${change === 1 ? "friend goes" : "friends go"} home. Bye bye!`);
        }
      }, 2600);
      later(() => {
        const say = type === "come" ? `${start} friends, and ${change} more came. How many friends are there now?` : `There were ${start}. ${change} went home. How many friends are left?`;
        state.question.say = say;
        NB.speak(say);
        renderChoices(state.question.answer, 12);
        state.interactive = true;
      }, 4600 + change * 450);
    } else if (type === "ten") {
      const pad = rowsOf(5, 10);
      makeLand(6, pad);
      lookFrom(true);
      const start = NB.randomInt(hard ? 4 : 6, 8);
      putOut(mix(start, a), pad);
      state.mode = "ten";
      state.question = { target: 10, start, pad };
      state.kind = b;
      renderTray([b, ...NB.shuffle(animals()).filter((id) => id !== b).slice(0, 3)]);
      renderTools("ready");
      showCount();
      ask("Invite more friends to make 10!", `There are ${start} friends. Invite more to make 10! Press Ready when there are 10.`);
      state.interactive = true;
    } else {
      const hidden = NB.randomInt(1 + hard, 3 + hard);
      const seen = NB.randomInt(3, 9 - hidden);
      const total = hidden + seen;
      addProp("house", 0, -1.9, SCALE);
      [3, 4].forEach((z) => [4, 5, 6, 7].forEach((x) => state.blocked.add(`${x},${z}`)));
      putOut(mix(seen, a), NB.shuffle(freeCells().filter((c) => c.z >= 5 && (c.x + c.z) % 2 === 0)));
      state.question = {
        answer: hidden,
        list: all,
        seen,
        total,
        reveal(done) {
          const cells = freeCells().filter((c) => c.z >= 5).slice(0, hidden);
          const out = cells.map((cell, i) => {
            const friend = makeFriend(a, cell.x, cell.z);
            hopIn(friend, 0, -1.2, i * 350);
            return friend;
          });
          later(() => countAlong(out, () => done(`${seen} and ${hidden} make ${total}!`)), 1000 + hidden * 350);
        },
      };
      ask(`${total} friends came. How many are hiding?`, `${total} friends came to play, but some are hiding in the house! I can see ${seen}. How many are hiding?`);
      renderChoices(hidden, 9);
      state.interactive = true;
    }
  }

  /* ------------------------------------------------------------------ answers */

  function handleChoice(event) {
    const button = event.target.closest("[data-choice]");
    if (!button || !state.active || !state.interactive || state.counting || button.disabled) return;
    NB.audio();
    if (state.mode === "free") {
      serveFood(button);
      return;
    }
    if (state.mode !== "count") return;
    const { answer, list, reveal, seen, total } = state.question;
    if (Number(button.dataset.choice) !== answer) {
      state.tries += 1;
      button.classList.add("is-wrong");
      button.disabled = true;
      NB.sfx.wrong();
      setHelper("think");
      NB.speak(reveal ? `Try again! Start at ${seen} and count up to ${total}.` : "Try again! Tap each friend to count.");
      return;
    }
    button.classList.add("is-correct");
    ui.choices.querySelectorAll("button").forEach((b) => (b.disabled = true));
    solved(list, null, reveal);
  }

  /** Cheer, count the friends out loud, then go on. */
  function solved(list, line, reveal) {
    state.interactive = false;
    const first = state.tries === 0;
    if (first) state.firstTry += 1;
    state.results[state.index] = first ? "first" : "later";
    renderDots();
    setHelper("cheer");
    NB.sfx.correct();
    const rect = ui.stage.getBoundingClientRect();
    NB.confetti(rect.left + rect.width / 2, rect.top + rect.height * 0.4, { count: first ? 32 : 18, power: 0.9 });
    const end = (text) => {
      NB.speak(text);
      state.friends.forEach((friend) => jump(friend, true));
      later(() => {
        state.index += 1;
        nextQuestion();
      }, 1900);
    };
    if (reveal) reveal(end);
    else {
      const friends = list();
      countAlong(friends, () => end(line || `${friends.length}! ${NB.pick(NB.PRAISE)}`));
    }
  }

  function finish() {
    state.interactive = false;
    const total = ROUND[state.level];
    const stars = state.level === 1 ? (state.mistakes <= 1 ? 3 : state.mistakes <= 3 ? 2 : 1) : state.firstTry >= total ? 3 : state.firstTry >= total - 2 ? 2 : 1;
    const known = kindsOpen().length;
    town.rounds += 1;
    const friend = NB.pals.LIST[known];
    const news = friend ? ` ${friend.e} A ${friend.one} can now visit your Friend Town!` : "";
    NB.finishGame({
      id: "town",
      level: state.level,
      stars,
      detail: (state.level === 1 ? `You gave ${total} parties!` : `${state.firstTry} of ${total} right on the first try.`) + news,
    });
  }

  /* ------------------------------------------------------------------ my friend town */

  const sizeFor = (count) => (count <= 16 ? 6 : count <= 40 ? 8 : count <= 70 ? 10 : 12);

  /** The land is big enough for the number of friends and for wherever they stand. */
  function townSize(count, friends) {
    let size = sizeFor(count);
    while (size < GRID && friends.some(({ x, z }) => Math.min(x, z) < bounds(size)[0] || Math.max(x, z) > bounds(size)[1])) size += 2;
    return size;
  }

  function grow(count) {
    const size = Math.max(state.size, townSize(count, state.friends));
    if (size === state.size) return;
    makeLand(size);
    NB.toast("<b>Your town is growing! 🌱</b>");
  }

  /** Ten spots for the next team, and what they will build. */
  function renderGoal() {
    const next = NB.pals.BUILDINGS[built()];
    ui.goal.hidden = state.wish?.type === "feed";
    ui.goal.innerHTML = "";
    if (!next) {
      ui.goal.append(NB.el("span", "goal-text", "👑 100 friends built the whole town!"));
      return;
    }
    const left = (built() + 1) * 10 - state.friends.length;
    const frame = NB.el("span", "goal-frame");
    for (let i = 0; i < 10; i += 1) frame.append(NB.el("i", i < 10 - left ? "is-on" : ""));
    ui.goal.append(frame, NB.el("span", "goal-text", `${left} more`), NB.el("span", "goal-prize", next.e));
    ui.goal.setAttribute("aria-label", `${left} more friends to build the ${next.name}`);
  }

  /** Five wishes fill the row of hearts and give a star. */
  function renderHearts() {
    ui.dots.innerHTML = "";
    for (let i = 0; i < WISHES_FOR_STAR; i += 1) ui.dots.append(NB.el("span", "town-heart", i < town.wishes % WISHES_FOR_STAR ? "❤️" : "🤍"));
  }

  function startFree() {
    clearScene();
    state.mode = "free";
    state.question = { say: "" };
    state.tool = "add";
    state.lastWish = null;
    state.lastInvite = 0;
    makeLand(townSize(Math.max(town.items.length, town.best), town.items));
    fitCamera(true);
    town.items.forEach(({ k, x, z }, i) => dropIn(makeFriend(k, x, z), Math.min(i * 25, 1200)));
    state.helper = NB.pick(NB.PUPS);
    setHelper();
    renderHearts();
    renderGoal();
    riseSite(false);
    showCount();
    state.kind = "bunny";
    ui.choices.hidden = true;
    renderTray(kindsOpen().map((pal) => pal.id));
    renderTools("free");
    const n = town.items.length;
    quietPrompt();
    NB.speak(n ? `Welcome back! ${friendsWord(n)} ${n === 1 ? "is" : "are"} waiting for you!` : state.question.say);
    state.interactive = true;
    if (n >= 3) nextWish(3200);
    if (!n) later(() => showHint("Tap a friend to invite them"), 700);
  }

  function party(count = 44) {
    NB.sfx.fanfare();
    setHelper("cheer");
    const rect = ui.stage.getBoundingClientRect();
    NB.confetti(rect.left + rect.width / 2, rect.top + rect.height * 0.4, { count, power: 1.1 });
  }

  function afterFreeInvite(n) {
    state.lastInvite = performance.now();
    const isNew = MILESTONES.includes(n) && n > town.best;
    if (isNew) town.best = n;
    saveTown();
    renderTray(kindsOpen().map((pal) => pal.id));
    renderGoal();
    if (!isNew) {
      riseSite();
      if (!checkWish()) {
        const left = (built() + 1) * 10 - n;
        NB.speak(left > 0 && left <= 3 && built() < 10 ? `${n}! ${left} more!` : n, { rate: 1.1 });
      }
      if (!state.wish && n >= 3 && !state.wishDue) nextWish(1500);
      return;
    }
    const tens = n / 10;
    party();
    if (n < 10) {
      riseSite();
      NB.speak(`${n} friends! ${10 - n} more to build a house!`);
      NB.toast(`<b>🎉 ${n} friends! +1 ⭐</b>`, 2600);
    } else {
      const { e, name } = NB.pals.BUILDINGS[tens - 1];
      openBuilding(tens - 1);
      state.friends.slice(n - 10).forEach((friend) => jump(friend, true));
      NB.toast(`<b>${e} ${n} friends built ${NB.pals.a(name)}! +1 ⭐</b>`, 3400);
      NB.speak(n === 100 ? "Wow! 100 friends! 10 teams of 10! You built the castle, and the whole town!" : `${n} friends! ${tens} ${tens === 1 ? "team" : "teams"} of 10! You built the ${name}!`);
      if (n === 100) {
        [1200, 2400, 3600].forEach((ms) => later(() => party(60), ms));
        for (let i = 0; i < 10; i += 1) later(() => state.friends.slice(i * 10, i * 10 + 10).forEach((friend) => jump(friend, true)), 900 + i * 420);
      }
    }
    NB.awardBonus("town");
    if (state.wish) later(() => checkWish(), 4200);
    else {
      quietPrompt();
      nextWish(n === 100 ? 7000 : 4500);
    }
  }

  /* ------------------------------------------------------------------ wishes */

  const countOf = (kind) => state.friends.filter((f) => f.kind === kind).length;
  const face = (kind) => NB.pals.byId[kind].e;

  /** What the top line says when nobody is asking for anything. */
  function quietPrompt() {
    const next = NB.pals.BUILDINGS[built()];
    ui.prompt.textContent = next ? `${(built() + 1) * 10} friends can build ${NB.pals.a(next.name)}! ${next.e}` : "👑 My Friend Town";
    state.question.say = next ? `${(built() + 1) * 10} friends can build ${NB.pals.a(next.name)}! Who will you invite?` : "This is your friend town! You built it all!";
  }

  function dropWish() {
    state.wish?.bubble.remove();
    ui.tray.querySelector(".is-wanted")?.classList.remove("is-wanted");
    state.wish = null;
    state.wishDue = false;
  }

  function nextWish(ms) {
    state.wishDue = true;
    later(() => {
      if (state.wishDue) makeWish();
    }, ms);
  }

  /** A friend asks for something. Nothing has to be done: she can always just invite who she likes. */
  function makeWish() {
    dropWish();
    if (state.friends.length < 3) return;
    if (state.counting || !state.interactive || state.tool === "bye") {
      nextWish(1500);
      return;
    }
    const room = MAX_FRIENDS - state.friends.length;
    const kinds = animals();
    const wishes = [];
    if (room >= 1) {
      const kind = NB.pick(kinds);
      const most = Math.min(5, room, state.friends.length < 10 ? 3 : 5);
      wishes.push({ type: "more", kind, goal: countOf(kind) + NB.randomInt(1, most) });
    }
    const pairs = kinds.flatMap((a) => kinds.map((b) => ({ type: "pair", from: a, kind: b, gap: countOf(a) - countOf(b) })));
    const near = pairs.filter(({ from, gap }) => gap >= 1 && gap <= Math.min(4, room) && countOf(from) >= 2 && countOf(from) <= 10);
    if (near.length) wishes.push(NB.pick(near));
    const hungry = kinds.filter((kind) => countOf(kind) >= 2 && countOf(kind) <= 12);
    if (hungry.length) wishes.push({ type: "feed", kind: NB.pick(hungry) });
    const fresh = wishes.filter(({ type }) => type !== state.lastWish);
    const wish = NB.pick(fresh.length ? fresh : wishes);
    if (!wish) {
      quietPrompt();
      return;
    }
    if (wish.type === "feed" && performance.now() - state.lastInvite < 2500) {
      nextWish(1200); // she is busy inviting; do not take the buttons away
      return;
    }
    state.lastWish = wish.type;
    const asking = wish.type === "more" ? state.friends : state.friends.filter((f) => f.kind === (wish.from || wish.kind));
    wish.friend = NB.pick(asking);
    wish.bubble = NB.el("div", "wish-bubble", wish.type === "feed" ? NB.pals.food(wish.kind)[0] : face(wish.kind));
    ui.labels.append(wish.bubble);
    state.wish = wish;
    setHelper();
    if (wish.type === "feed") {
      clearLabels();
      ui.tray.hidden = true;
      renderGoal();
      renderChoices(countOf(wish.kind), 13, NB.pals.food(wish.kind)[0]);
    } else {
      // Bring the friend she needs into sight.
      renderTray(kindsOpen().map((pal) => pal.id));
      const button = ui.tray.querySelector(".is-wanted");
      const [tray, spot] = [ui.tray, button].map((el) => el.getBoundingClientRect());
      ui.tray.scrollBy({ left: spot.left + spot.width / 2 - tray.left - tray.width / 2, top: spot.top + spot.height / 2 - tray.top - tray.height / 2, behavior: "smooth" });
    }
    showWish();
    NB.speak(state.question.say);
    jump(wish.friend, true);
  }

  function showWish() {
    const { type, kind, from, goal } = state.wish;
    if (type === "more") {
      const left = goal - countOf(kind);
      ui.prompt.textContent = `${left} more ${face(kind)}, please!`;
      state.question.say = `Can ${left} more ${NB.pals.name(kind, left)} come and play?`;
    } else if (type === "pair") {
      ui.prompt.textContent = `One ${face(kind)} for each ${face(from)}!`;
      state.question.say = `There are ${countOf(from)} ${NB.pals.name(from, countOf(from))}. Each one wants a ${NB.pals.name(kind)} to play with! Invite more ${NB.pals.name(kind, 2)}!`;
    } else {
      const [picture, food] = NB.pals.food(kind);
      ui.prompt.textContent = `One ${picture} for each ${face(kind)}! How many?`;
      state.question.say = `The ${NB.pals.name(kind, 2)} are hungry! Each one wants one ${food}. How many do we need?`;
    }
  }

  /** After someone comes or goes. True when it said something about the wish. */
  function checkWish(gone = null) {
    const { wish } = state;
    if (!wish) return false;
    const have = countOf(wish.kind);
    const need = wish.type === "pair" ? countOf(wish.from) : wish.goal;
    if (gone && (gone === wish.friend || need === 0 || (wish.type === "pair" && have >= need))) {
      dropWish();
      quietPrompt();
      nextWish(2500);
      return false;
    }
    if (have >= need) {
      granted(wish.type === "pair" ? `${need} ${NB.pals.name(wish.from, need)} and ${have} ${NB.pals.name(wish.kind, have)}! The same! Everyone has a friend!` : `Thank you! Now there are ${have} ${NB.pals.name(wish.kind, have)}!`);
      state.friends.filter((f) => f.kind === wish.kind || f.kind === wish.from).forEach((f) => jump(f, true));
      return true;
    }
    if (need - have > MAX_FRIENDS - state.friends.length) {
      // No room left for that many: ask for something else.
      dropWish();
      quietPrompt();
      nextWish(1500);
      return false;
    }
    const before = wish.have ?? have;
    wish.have = have;
    showWish();
    if (gone || state.friends[state.friends.length - 1].kind !== wish.kind || before === have) return false;
    NB.speak(wish.type === "pair" ? `${have} ${NB.pals.name(wish.kind, have)}!` : `${need - have} more!`, { rate: 1.1 });
    return true;
  }

  function granted(line) {
    const spot = screenOf(state.wish.friend, 1.2);
    ["❤️", "💛", "💚"].forEach((heart, i) => later(() => NB.floatText(spot.x + (i - 1) * 26, spot.y, heart), i * 160));
    dropWish();
    town.wishes += 1;
    NB.saveProgress();
    NB.sfx.correct();
    setHelper("cheer");
    const full = town.wishes % WISHES_FOR_STAR === 0;
    renderHearts();
    ui.prompt.textContent = "Thank you! ❤️";
    state.question.say = line;
    NB.speak(line);
    if (full) {
      party(30);
      NB.toast(`<b>❤️ ${WISHES_FOR_STAR} friends are happy! +1 ⭐</b>`, 2800);
      NB.awardBonus("town");
    }
    nextWish(4200);
  }

  /** Hand out the snacks one each, so she can see if there are enough. */
  function serveFood(button) {
    const { wish } = state;
    if (wish?.type !== "feed") return;
    const [picture, food] = NB.pals.food(wish.kind);
    const eaters = inOrder(state.friends.filter((f) => f.kind === wish.kind));
    const snacks = Number(button.dataset.choice);
    const right = snacks === eaters.length;
    clearLabels();
    eaters.forEach((friend, i) => setLabel(friend, i < snacks ? picture : "❔", i));
    if (right) {
      button.classList.add("is-correct");
      ui.choices.querySelectorAll("button").forEach((b) => (b.disabled = true));
      granted(`${snacks} for ${eaters.length} ${NB.pals.name(wish.kind, 2)}! Yum yum!`);
      eaters.forEach((friend) => jump(friend, true));
      later(endFeed, 2600);
      return;
    }
    button.classList.add("is-wrong");
    button.disabled = true;
    NB.sfx.wrong();
    setHelper("think");
    const off = Math.abs(eaters.length - snacks);
    NB.speak(snacks < eaters.length ? `Oh no! ${off} ${NB.pals.name(wish.kind, off)} ${off === 1 ? "has" : "have"} no ${food}! Try again!` : `Too many! ${off} left over! Try again!`);
  }

  /** Put the friends to invite back where the snacks were. */
  function endFeed() {
    ui.choices.hidden = true;
    clearLabels();
    renderTray(kindsOpen().map((pal) => pal.id));
    renderGoal();
  }

  /** Everyone stands in neat rows: fives for a small town, tens for a big one. */
  function lineUp() {
    const n = state.friends.length;
    if (!n) return;
    clearLabels();
    const width = n > 20 ? 10 : 5;
    const kinds = NB.pals.LIST.map((pal) => pal.id);
    const sorted = [...state.friends].sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
    const cells = rowsOf(width, n, n <= width * 5 ? 2 : 1);
    sorted.forEach((friend, i) => Object.assign(friend, cells[i]));
    grow(n);
    state.interactive = false;
    sorted.forEach((friend, i) => {
      const from = friend.group.position.clone();
      friend.busy += 1;
      tween(
        700,
        (t) => {
          const e = easeInOut(t);
          friend.group.position.set(from.x + (at(friend.x) - from.x) * e, Math.abs(Math.sin(t * Math.PI * 2)) * 0.4, from.z + (at(friend.z) - from.z) * e);
          friend.group.scale.setScalar(1);
        },
        () => (friend.busy -= 1),
        Math.min(i * 12, 500)
      );
    });
    later(() => (state.interactive = true), 1300);
    saveTown();
    lookFrom(true);
    NB.sfx.combine(5);
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    if (tens && ones) {
      NB.speak(`Line up! ${tens} ${tens === 1 ? "ten" : "tens"} and ${ones} make ${n}!`);
      NB.toast(`<b>${tens * 10} + ${ones} = ${n}</b>`, 2800);
    } else NB.speak(tens ? `Line up! ${tens} ${tens === 1 ? "ten" : "tens"} make ${n}!` : `Line up! ${friendsWord(n)}!`);
  }

  function countTown() {
    const n = state.friends.length;
    if (!n) {
      NB.speak("Nobody is here yet. Invite a friend!");
      return;
    }
    state.counting = true;
    countAlong(state.friends, () => {
      state.counting = false;
      NB.speak(`${friendsWord(n)}! ${n >= 5 ? "What a big town!" : ""}`);
      state.friends.forEach((friend) => jump(friend, true));
      later(clearLabels, 2600);
    });
  }

  /* ------------------------------------------------------------------ taps */

  /** The snack question is open, or its thank-you is still showing. */
  const feeding = () => state.mode === "free" && !ui.choices.hidden;

  /** Tap the hungry ones to number them, just like in level 2. */
  function countEater(friend) {
    const { wish } = state;
    if (!wish) return;
    const eaters = state.friends.filter((f) => f.kind === wish.kind);
    if (eaters.some((f) => f.label && !Number(f.label.textContent))) clearLabels(); // snacks from the last try
    state.question.list = () => eaters;
    markFriend(friend);
  }

  function handleTap(event) {
    if (!state.interactive || state.counting) return;
    const rect = ui.canvas.getBoundingClientRect();
    three.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    three.raycaster.setFromCamera(three.ndc, three.camera);
    const buildings = state.mode === "free" ? three.plots.map((plot) => plot.mesh) : [];
    const hit = three.raycaster.intersectObjects([...state.friends.map((f) => f.hit), ...buildings, three.ground], false)[0];
    if (!hit) return;
    NB.audio();
    const { friend, building } = hit.object.userData;
    if (building !== undefined) {
      if (!feeding()) visitBuilding(building);
      return;
    }
    if (friend) {
      if (state.mode === "count") markFriend(friend);
      else if (feeding()) countEater(friend);
      else if (state.mode === "free" ? state.tool === "bye" : friend.added) waveBye(friend);
      else if (friend === state.wish?.friend) {
        jump(friend, true);
        NB.sfx.pop();
        NB.speak(state.question.say);
      } else {
        jump(friend, true);
        NB.sfx.pop();
        const line = NB.pals.byId[friend.kind].helper ? `I'm ${NB.pals.name(friend.kind)}!` : `Hello, ${NB.pals.name(friend.kind)}!`;
        NB.speak(line);
      }
      return;
    }
    if (state.mode === "count" || (state.mode === "free" && (state.tool !== "add" || feeding()))) return;
    const x = Math.round(hit.point.x + (GRID - 1) / 2);
    const z = Math.round(hit.point.z + (GRID - 1) / 2);
    const [min, max] = bounds(state.size);
    if (Math.min(x, z) < min || Math.max(x, z) > max || state.blocked.has(`${x},${z}`) || friendAt(x, z)) {
      NB.sfx.boing();
      return;
    }
    invite(state.kind, { x, z });
  }

  ui.canvas.addEventListener("pointerdown", (event) => {
    if (pointer || !state.active) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, az: view.azTarget, el: view.elTarget };
    try {
      ui.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Dragging still works without capture.
    }
  });
  ui.canvas.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (Math.hypot(dx, dy) > 9) pointer.moved = true;
    if (!pointer.moved) return;
    view.az = view.azTarget = pointer.az - dx * 0.01;
    view.el = view.elTarget = NB.clamp(pointer.el + dy * 0.006, 0.4, 1.3);
  });
  const endPointer = (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const tapped = !pointer.moved && event.type === "pointerup";
    pointer = null;
    if (tapped && state.active) handleTap(event);
  };
  ui.canvas.addEventListener("pointerup", endPointer);
  ui.canvas.addEventListener("pointercancel", endPointer);

  const turn = (by) => {
    NB.sfx.tap();
    view.azTarget += by;
  };
  ui.left.addEventListener("click", () => turn(-Math.PI / 4));
  ui.right.addEventListener("click", () => turn(Math.PI / 4));
  ui.choices.addEventListener("click", handleChoice);
  ui.speak.addEventListener("click", () => state.question?.say && NB.speak(state.question.say));

  ui.tray.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || !state.interactive || state.counting) return;
    NB.audio();
    if (button.dataset.locked) {
      NB.sfx.tap();
      NB.toast(`<b>❓ ${button.dataset.locked} more friends to meet!</b> Finish a level to meet the next one.`, 3000);
      NB.speak("Finish a level to meet a new friend!");
      return;
    }
    state.kind = button.dataset.pal;
    if (state.tool === "bye") {
      state.tool = "add";
      renderTools(state.mode === "free" ? "free" : "ready");
    }
    ui.tray.querySelectorAll(".pal-button").forEach((b) => b.classList.toggle("is-on", b === button));
    invite(state.kind);
  });

  ui.tools.addEventListener("click", (event) => {
    const tool = event.target.closest("[data-tool]")?.dataset.tool;
    if (!tool || !state.interactive || state.counting) return;
    NB.audio();
    if (tool === "ready") checkInvite();
    else if (tool === "line") lineUp();
    else if (tool === "count") countTown();
    else {
      NB.sfx.tap();
      if (feeding()) {
        // Not now: she would rather invite friends.
        if (state.wish) {
          dropWish();
          quietPrompt();
          nextWish(9000);
        }
        endFeed();
      }
      state.tool = tool;
      renderTools("free");
      if (tool === "bye") showHint("Tap a friend to wave bye", 2400);
    }
  });

  /* ------------------------------------------------------------------ loop */

  function draw() {
    const across = Math.cos(view.el) * view.dist;
    three.camera.position.set(across * Math.sin(view.az), 0.3 + Math.sin(view.el) * view.dist, across * Math.cos(view.az) - view.back);
    three.camera.lookAt(0, 0.3, -view.back);
    three.renderer.render(three.scene, three.camera);
    const { width, height } = ui.stage.getBoundingClientRect();
    state.friends.forEach((friend) => {
      if (!friend.label) return;
      const point = friend.group.position.clone();
      point.y += 1.35;
      point.project(three.camera);
      friend.label.style.left = `${((point.x + 1) / 2) * width}px`;
      friend.label.style.top = `${((1 - point.y) / 2) * height}px`;
    });
    if (state.wish) {
      const { friend, bubble } = state.wish;
      bubble.hidden = Boolean(friend.label);
      const point = friend.group.position.clone();
      point.y += 1.5;
      point.project(three.camera);
      bubble.style.left = `${((point.x + 1) / 2) * width}px`;
      bubble.style.top = `${((1 - point.y) / 2) * height}px`;
    }
  }

  function frame(now) {
    if (!state.active || !three) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (lastTime || now)) / 1000);
    lastTime = now;
    const k = 1 - 0.0015 ** dt;
    view.az += (view.azTarget - view.az) * k;
    view.el += (view.elTarget - view.el) * k;
    view.dist += (view.distTarget - view.dist) * k;
    const running = tweens;
    tweens = [];
    const keep = running.filter((t) => {
      if (now < t.start) return true;
      const p = NB.clamp((now - t.start) / t.duration, 0, 1);
      t.step(p);
      if (p < 1) return true;
      t.done?.();
      return false;
    });
    tweens = [...keep, ...tweens]; // a finished tween may have started another
    if (!calm?.matches) {
      const s = now / 1000;
      state.friends.forEach((friend) => {
        if (friend.busy) return;
        const t = s + friend.phase;
        if (NB.pals.byId[friend.kind].flies) friend.inner.position.y = 0.2 + Math.sin(t * 2.2) * 0.12;
        else {
          const hop = (t % 4) / 0.4;
          friend.inner.position.y = hop < 1 ? Math.sin(hop * Math.PI) * 0.16 : 0;
        }
        friend.inner.rotation.y = Math.sin(t * 0.8) * 0.25;
      });
    }
    draw();
  }

  /* ------------------------------------------------------------------ start / stop */

  async function start(level) {
    stop();
    state.active = true;
    state.session += 1;
    const { session } = state;
    Object.assign(state, { level, index: 0, results: [], mistakes: 0, firstTry: 0, tries: 0, question: null, interactive: false, mode: level === FREE ? "free" : "count" });
    [ui.choices, ui.goal, ui.tray, ui.tools, ui.counter, ui.hint].forEach((el) => (el.hidden = true));
    ui.dots.innerHTML = "";
    ui.prompt.textContent = "Calling the friends…";
    ui.loading.hidden = false;
    ui.loading.textContent = "Loading Friend Town…";
    NB.showScreen("town");
    try {
      await loadThree();
    } catch {
      if (state.session === session) ui.loading.textContent = "Oops! Friend Town could not load. Check the internet and try again.";
      return;
    }
    if (!state.active || state.session !== session) return;
    try {
      setupThree();
    } catch {
      ui.loading.textContent = "Sorry, this device can't show 3D.";
      return;
    }
    ui.loading.hidden = true;
    requestAnimationFrame(() => {
      if (!state.active || state.session !== session) return;
      view.az = START_TURN;
      view.el = 0.6;
      lookFrom();
      if (level === FREE) startFree();
      else nextQuestion();
      resize();
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    });
  }

  function stop() {
    state.active = false;
    state.interactive = false;
    state.timers.forEach((id) => window.clearTimeout(id));
    state.timers = [];
    cancelAnimationFrame(rafId);
    rafId = 0;
    pointer = null;
    clearScene();
  }

  function reset() {
    if (!state.active || !state.interactive || state.mode !== "invite") return;
    NB.sfx.poof();
    clearLabels();
    [...state.friends].forEach((friend) => sendHome(friend));
    showCount();
  }

  NB.registerGame("town", { start, stop, reset, canReset: (level) => level === 1 });

  // A little window for testing.
  NB.town = {
    state, view, saved: town, screenOf, feeding, askNow: makeWish, visit: visitBuilding,
    tweens: () => tweens.length,
    plots: () => three.plots,
    bye: (i) => waveBye(state.friends[i]),
    /** How many corners of the land and tops of buildings are outside the picture. */
    offscreen() {
      const half = state.size / 2;
      const back = -half - STREET * PLOTS[state.size].rows;
      const points = [[-half, 0, half], [half, 0, half], [-half, 0, back], [half, 0, back]];
      three.plots.forEach(({ sign }) => points.push([sign.position.x, sign.position.y + 0.2, sign.position.z]));
      return points.filter(([x, y, z]) => {
        const p = new THREE.Vector3(x, y, z).project(three.camera);
        return Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      }).length;
    },
  };
})();
