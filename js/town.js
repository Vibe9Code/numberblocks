/*
 * Friend Town 3D – invite cube friends onto a grass board and count them.
 *   Level 1  Invite friends   put out exactly the number asked for, then press Ready
 *   Level 2  Count friends    tap friends to number them, then pick the answer
 *   Level 3  Come and go      more come, some go home, make 10, who is hiding in the house?
 *   My Friend Town            add as many as you like (up to 100), line them up in tens, count them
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
  const LABEL_COLORS = ["#FF8A3D", "#3399FF", "#00A85F", "#FF4FB8", "#8A3FFC", "#E59A00", "#FF4B4B"];
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");

  const $ = (id) => document.querySelector(`#town${id}`);
  const ui = {
    screen: $("Screen"), dots: $("Dots"), prompt: $("PromptText"), speak: $("Speak"), stage: $("Stage"), canvas: $("Canvas"),
    labels: $("Labels"), helper: $("Friend"), counter: $("Counter"), hint: $("Hint"), loading: $("Loading"),
    choices: $("Choices"), tray: $("Tray"), tools: $("Tools"), left: $("TurnLeft"), right: $("TurnRight"),
  };

  const state = {
    active: false, session: 0, level: 1, mode: "invite", index: 0, results: [], mistakes: 0, firstTry: 0, tries: 0,
    question: null, interactive: false, tool: "add", kind: "bunny", friends: [], blocked: new Set(), size: 6, timers: [], helper: "biscuit", counting: false,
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
    return { items, rounds: whole(raw.rounds, 1e6), best: whole(raw.best, MAX_FRIENDS) };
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
    const radius = (state.size / 2 + 0.35) * (camera.aspect < 1 ? 1.34 : 1.18);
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
  function emptyFloor() {
    three.floor.traverse((node) => {
      if (!node.isMesh || node.material === three.material) return;
      node.material.map?.dispose();
      node.material.dispose();
      node.geometry.dispose();
    });
    three.floor.clear();
    three.ground = null;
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
    fitCamera();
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

  function clearLabels() {
    state.friends.forEach((friend) => {
      friend.label?.remove();
      friend.label = null;
    });
    ui.labels.innerHTML = "";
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

  function renderChoices(answer, max = 20) {
    ui.choices.innerHTML = "";
    ui.choices.hidden = false;
    NB.makeChoices(answer, 3, { min: 1, max, spread: 2 }).forEach((value) => {
      const button = NB.el("button", "choice-button", value);
      button.type = "button";
      button.dataset.choice = String(value);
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
      NB.speak(`That's a ${NB.pals.name(friend.kind)}!`);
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
    if (!button || !state.active || !state.interactive || state.mode !== "count" || button.disabled) return;
    NB.audio();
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

  function startFree() {
    clearScene();
    state.mode = "free";
    state.question = { say: "This is your friend town! Tap a friend to invite them." };
    state.tool = "add";
    makeLand(townSize(town.items.length, town.items));
    fitCamera(true);
    town.items.forEach(({ k, x, z }, i) => dropIn(makeFriend(k, x, z), Math.min(i * 25, 1200)));
    state.helper = NB.pick(NB.PUPS);
    setHelper();
    renderDots();
    showCount();
    state.kind = "bunny";
    ui.choices.hidden = true;
    renderTray(kindsOpen().map((pal) => pal.id));
    renderTools("free");
    const n = town.items.length;
    ui.prompt.textContent = "My Friend Town";
    NB.speak(n ? `Welcome back! ${friendsWord(n)} ${n === 1 ? "is" : "are"} waiting for you!` : state.question.say);
    state.interactive = true;
    if (!n) later(() => showHint("Tap a friend to invite them"), 700);
  }

  function afterFreeInvite(n) {
    saveTown();
    renderTray(kindsOpen().map((pal) => pal.id));
    const tens = n / 10;
    if (!MILESTONES.includes(n)) {
      NB.speak(n, { rate: 1.1 });
      return;
    }
    const isNew = n > town.best;
    NB.speak(n === 100 ? "Wow! 100 friends! That's 10 tens!" : n >= 10 ? `${n} friends! That's ${tens} ${tens === 1 ? "ten" : "tens"}!` : `${n} friends!`);
    if (!isNew) return;
    town.best = n;
    NB.toast(`<b>🎉 ${n} friends!${n >= 10 ? ` ${tens} ${tens === 1 ? "ten" : "tens"}!` : ""} +1 ⭐</b>`, 2600);
    NB.sfx.fanfare();
    setHelper("cheer");
    const rect = ui.stage.getBoundingClientRect();
    NB.confetti(rect.left + rect.width / 2, rect.top + rect.height * 0.4, { count: 44, power: 1.1 });
    NB.awardBonus("town");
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

  function handleTap(event) {
    if (!state.interactive || state.counting) return;
    const rect = ui.canvas.getBoundingClientRect();
    three.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    three.raycaster.setFromCamera(three.ndc, three.camera);
    const hit = three.raycaster.intersectObjects([...state.friends.map((f) => f.hit), three.ground], false)[0];
    if (!hit) return;
    NB.audio();
    const { friend } = hit.object.userData;
    if (friend) {
      if (state.mode === "count") markFriend(friend);
      else if (state.mode === "free" ? state.tool === "bye" : friend.added) waveBye(friend);
      else {
        jump(friend, true);
        NB.sfx.pop();
        const line = NB.pals.byId[friend.kind].helper ? `I'm ${NB.pals.name(friend.kind)}!` : `Hello, ${NB.pals.name(friend.kind)}!`;
        NB.speak(line);
      }
      return;
    }
    if (state.mode === "count" || (state.mode === "free" && state.tool !== "add")) return;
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
      state.tool = tool;
      renderTools("free");
      if (tool === "bye") showHint("Tap a friend to wave bye", 2400);
    }
  });

  /* ------------------------------------------------------------------ loop */

  function draw() {
    const across = Math.cos(view.el) * view.dist;
    three.camera.position.set(across * Math.sin(view.az), 0.3 + Math.sin(view.el) * view.dist, across * Math.cos(view.az));
    three.camera.lookAt(0, 0.3, 0);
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
    [ui.choices, ui.tray, ui.tools, ui.counter, ui.hint].forEach((el) => (el.hidden = true));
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
  NB.town = { state, view, saved: town, screenOf, tweens: () => tweens.length };
})();
