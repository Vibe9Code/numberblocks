/*
 * Cube Pups 3D – real 3D cubes (three.js) to grow spatial thinking.
 *   Level 1  Build it      fill see-through shapes / build N cubes for a pup
 *   Level 2  Count it      count cubes you can all see (turn the model around)
 *   Level 3  Hidden cubes  some cubes hide behind or under others
 *   Free Build             tap to add or take away, find cubes and squares
 * three.js is loaded only when this game opens so the title screen stays fast.
 */
(() => {
  "use strict";

  const NB = window.NB;
  const THREE_URL = new URL("vendor/three.module.min.js", document.baseURI).href;

  const ROUND = { 1: 5, 2: 6, 3: 6 };
  const MIN_ELEVATION = 0.22;
  const MAX_ELEVATION = 1.25;
  const COUNT_COLORS = ["#FF8A3D", "#3399FF", "#00B86B", "#FF4FB8", "#8A3FFC", "#FFC21A", "#FF4B4B"];

  const ui = {
    screen: document.querySelector("#cubeScreen"),
    dots: document.querySelector("#cubeDots"),
    prompt: document.querySelector("#cubePromptText"),
    speak: document.querySelector("#cubeSpeak"),
    stage: document.querySelector("#cubeStage"),
    canvas: document.querySelector("#cubeCanvas"),
    labels: document.querySelector("#cubeLabels"),
    friend: document.querySelector("#cubeFriend"),
    counter: document.querySelector("#cubeCounter"),
    hint: document.querySelector("#cubeHint"),
    loading: document.querySelector("#cubeLoading"),
    choices: document.querySelector("#cubeChoices"),
    tools: document.querySelector("#cubeTools"),
    turnLeft: document.querySelector("#cubeTurnLeft"),
    turnRight: document.querySelector("#cubeTurnRight"),
  };

  const state = {
    active: false,
    session: 0,
    level: 1,
    mode: "build",
    index: 0,
    results: [],
    mistakes: 0,
    firstTry: 0,
    tries: 0,
    question: null,
    interactive: false,
    tool: "add",
    friend: "biscuit",
    timers: [],
    boardSize: 4,
    maxHeight: 4,
    offsetX: 0,
    offsetZ: 0,
    cubes: new Map(),
    ghosts: new Map(),
    celebrated: new Set(),
    lastBuildFriend: null,
  };

  const view = { az: 0.7, azTarget: 0.7, el: 0.62, elTarget: 0.62, dist: 10, center: null };

  let THREE = null;
  let loadPromise = null;
  let three = null; // renderer, scene, camera, ...
  let rafId = 0;
  let lastTime = 0;
  const animations = [];
  let pointer = null;

  /* ------------------------------------------------------------------ helpers */

  function later(fn, ms) {
    const session = state.session;
    const id = window.setTimeout(() => {
      state.timers = state.timers.filter((t) => t !== id);
      if (state.active && state.session === session) fn();
    }, ms);
    state.timers.push(id);
  }

  const key = (x, y, z) => `${x},${y},${z}`;

  function loadThree() {
    if (!loadPromise) {
      loadPromise = import(THREE_URL).then((module) => {
        THREE = module;
        return module;
      });
      loadPromise.catch(() => {
        loadPromise = null;
      });
    }
    return loadPromise;
  }

  function colorForCount(count, index) {
    if (count === 7) return NB.RAINBOW_SEVEN[index % 7];
    if (count >= 1 && count <= 10) return NB.BLOCK_COLORS[count];
    return NB.RAINBOW_SEVEN[index % 7];
  }

  /* ------------------------------------------------------------------ three.js setup */

  function faceTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "rgba(255, 105, 140, 0.45)";
    ctx.beginPath();
    ctx.ellipse(52, 168, 24, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(204, 168, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    [84, 172].forEach((x) => {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(x, 104, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#111111";
      ctx.beginPath();
      ctx.arc(x + 4, 110, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + 9, 102, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "#111111";
    ctx.beginPath();
    ctx.moveTo(86, 162);
    ctx.quadraticCurveTo(128, 232, 170, 162);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FF6F8E";
    ctx.beginPath();
    ctx.moveTo(106, 192);
    ctx.quadraticCurveTo(128, 214, 150, 192);
    ctx.quadraticCurveTo(128, 182, 106, 192);
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function boardTexture(size) {
    const canvas = document.createElement("canvas");
    const cell = 64;
    canvas.width = cell * size;
    canvas.height = cell * size;
    const ctx = canvas.getContext("2d");
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        ctx.fillStyle = (x + z) % 2 ? "#B6EBA6" : "#C9F3BB";
        ctx.fillRect(x * cell, z * cell, cell, cell);
      }
    }
    ctx.strokeStyle = "rgba(60, 140, 70, 0.45)";
    ctx.lineWidth = 3;
    for (let i = 0; i <= size; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, size * cell);
      ctx.moveTo(0, i * cell);
      ctx.lineTo(size * cell, i * cell);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function setupThree() {
    if (three) return three;
    const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x9fd39a, 1.7);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -7;
    sun.shadow.camera.right = 7;
    sun.shadow.camera.top = 7;
    sun.shadow.camera.bottom = -7;
    sun.shadow.bias = -0.0015;
    scene.add(sun);

    const floorGroup = new THREE.Group();
    const cubeGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    scene.add(floorGroup, cubeGroup, ghostGroup);

    const cubeGeometry = new THREE.BoxGeometry(0.96, 0.96, 0.96);
    const edgeGeometry = new THREE.EdgesGeometry(cubeGeometry);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x1b2233, transparent: true, opacity: 0.4 });
    const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
    const ghostEdgeMaterial = new THREE.LineBasicMaterial({ color: 0x2f8cff, transparent: true, opacity: 0.9 });

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.MeshStandardMaterial({ map: faceTexture(), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    face.position.z = 0.485;

    three = {
      renderer,
      scene,
      camera,
      floorGroup,
      cubeGroup,
      ghostGroup,
      cubeGeometry,
      edgeGeometry,
      edgeMaterial,
      ghostMaterial,
      ghostEdgeMaterial,
      face,
      floorTarget: null,
      raycaster: new THREE.Raycaster(),
      ndc: new THREE.Vector2(),
    };
    view.center = new THREE.Vector3(0, 1, 0);

    const resize = () => resizeRenderer();
    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(ui.stage);
    }
    window.addEventListener("resize", resize);
    return three;
  }

  function resizeRenderer() {
    if (!three) return;
    const rect = ui.stage.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    three.renderer.setSize(rect.width, rect.height, false);
    three.camera.aspect = rect.width / rect.height;
    three.camera.updateProjectionMatrix();
    fitCamera();
  }

  function disposeGroup(group) {
    while (group.children.length) {
      const child = group.children.pop();
      child.traverse?.((node) => {
        if (node.material && node.material !== three.edgeMaterial && node.material !== three.ghostMaterial && node.material !== three.ghostEdgeMaterial) {
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          materials.forEach((m) => {
            if (m === three.face.material) return;
            m.map?.dispose?.();
            m.dispose?.();
          });
        }
        if (node.geometry && node.geometry !== three.cubeGeometry && node.geometry !== three.edgeGeometry && node !== three.face) {
          node.geometry.dispose?.();
        }
      });
    }
  }

  function clearScene() {
    if (!three) return;
    three.face.removeFromParent();
    three.face.visible = true;
    disposeGroup(three.cubeGroup);
    disposeGroup(three.ghostGroup);
    disposeGroup(three.floorGroup);
    state.cubes.clear();
    state.ghosts.clear();
    animations.length = 0;
    ui.labels.innerHTML = "";
  }

  /* ------------------------------------------------------------------ floor + camera */

  function makeBoard(size) {
    const group = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshStandardMaterial({ map: boardTexture(size), roughness: 0.9 })
    );
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    top.userData.floor = true;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.36, 0.34, size + 0.36),
      new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 })
    );
    base.position.y = -0.175;
    base.receiveShadow = true;
    group.add(base, top);
    top.position.y = 0.002;
    three.floorGroup.add(group);
    three.floorTarget = top;
  }

  function makeDisc(radius) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.04, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: 0xa8e59b, roughness: 0.95 })
    );
    disc.position.y = -0.15;
    disc.receiveShadow = true;
    three.floorGroup.add(disc);
    three.floorTarget = null;
  }

  function fitCamera() {
    if (!three) return;
    const camera = three.camera;
    let radius;
    if (state.mode === "count") {
      const q = state.question;
      const dims = q ? q.dims : { x: 2, y: 2, z: 2 };
      radius = Math.sqrt(dims.x * dims.x + dims.y * dims.y + dims.z * dims.z) / 2 + 0.6;
    } else {
      const half = state.boardSize / 2 + 0.2;
      radius = Math.sqrt(half * half * 2 + (state.maxHeight * 0.3) ** 2) * 0.92;
    }
    const vfov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    view.dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 1.02;
  }

  /** Tall phone screens look down a little more so the board fills the space. */
  function defaultElevation() {
    return three && three.camera.aspect < 0.8 ? 0.82 : 0.62;
  }

  function placeCamera() {
    const c = view.center;
    const cosEl = Math.cos(view.el);
    three.camera.position.set(
      c.x + view.dist * cosEl * Math.sin(view.az),
      c.y + view.dist * Math.sin(view.el),
      c.z + view.dist * cosEl * Math.cos(view.az)
    );
    three.camera.lookAt(c);
  }

  /* ------------------------------------------------------------------ cubes */

  function worldOf(x, y, z) {
    return { x: x + state.offsetX, y: y + 0.5, z: z + state.offsetZ };
  }

  function makeCubeMesh(color) {
    const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55, metalness: 0 });
    const mesh = new THREE.Mesh(three.cubeGeometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const edges = new THREE.LineSegments(three.edgeGeometry, three.edgeMaterial);
    mesh.add(edges);
    return mesh;
  }

  function addCube(x, y, z, color, { animate = "drop", delay = 0, track = true } = {}) {
    const mesh = makeCubeMesh(color);
    const p = worldOf(x, y, z);
    mesh.position.set(p.x, p.y, p.z);
    mesh.userData.cell = { x, y, z };
    three.cubeGroup.add(mesh);
    if (track) state.cubes.set(key(x, y, z), mesh);
    if (animate === "drop") {
      mesh.position.y = p.y + 1.6;
      animations.push({ mesh, type: "drop", start: performance.now() + delay, duration: 260, from: p.y + 1.6, to: p.y });
    } else if (animate === "pop") {
      mesh.scale.setScalar(0.001);
      animations.push({ mesh, type: "pop", start: performance.now() + delay, duration: 320 });
    }
    return mesh;
  }

  function removeCube(cellKey, { animate = true } = {}) {
    const mesh = state.cubes.get(cellKey);
    if (!mesh) return;
    state.cubes.delete(cellKey);
    if (three.face.parent === mesh) three.face.removeFromParent();
    if (!animate) {
      mesh.removeFromParent();
      mesh.material.dispose();
      return;
    }
    animations.push({
      mesh,
      type: "shrink",
      start: performance.now(),
      duration: 200,
      done() {
        mesh.removeFromParent();
        mesh.material.dispose();
      },
    });
  }

  function columnHeight(x, z) {
    let y = 0;
    while (state.cubes.has(key(x, y, z))) y += 1;
    return y;
  }

  /** Put the smiley face on the top-front cube. */
  function updateFace() {
    let best = null;
    state.cubes.forEach((mesh) => {
      const c = mesh.userData.cell;
      if (!best) {
        best = mesh;
        return;
      }
      const b = best.userData.cell;
      if (c.y > b.y || (c.y === b.y && (c.z > b.z || (c.z === b.z && c.x < b.x)))) best = mesh;
    });
    if (best) {
      best.add(three.face);
    } else {
      three.face.removeFromParent();
    }
  }

  function recolorByCount() {
    const list = [...state.cubes.values()].sort((a, b) => a.userData.cell.y - b.userData.cell.y);
    const count = list.length;
    list.forEach((mesh, index) => {
      mesh.material.color.set(colorForCount(count, index));
    });
  }

  function setXray(on) {
    state.cubes.forEach((mesh) => {
      mesh.material.transparent = on;
      mesh.material.opacity = on ? 0.38 : 1;
      mesh.material.depthWrite = !on;
      mesh.material.needsUpdate = true;
    });
    three.face.visible = !on;
  }

  /* ------------------------------------------------------------------ ghosts (build level) */

  function addGhost(x, y, z) {
    const mesh = new THREE.Mesh(three.cubeGeometry, three.ghostMaterial);
    const p = worldOf(x, y, z);
    mesh.position.set(p.x, p.y, p.z);
    mesh.userData.cell = { x, y, z };
    mesh.add(new THREE.LineSegments(three.edgeGeometry, three.ghostEdgeMaterial));
    mesh.renderOrder = 2;
    three.ghostGroup.add(mesh);
    state.ghosts.set(key(x, y, z), mesh);
  }

  /* ------------------------------------------------------------------ shapes */

  function cellsFromHeights(heights) {
    const cells = [];
    heights.forEach((row, x) => {
      row.forEach((h, z) => {
        for (let y = 0; y < h; y += 1) cells.push({ x, y, z });
      });
    });
    return cells;
  }

  function dimsOf(cells) {
    const max = { x: 0, y: 0, z: 0 };
    cells.forEach((c) => {
      max.x = Math.max(max.x, c.x + 1);
      max.y = Math.max(max.y, c.y + 1);
      max.z = Math.max(max.z, c.z + 1);
    });
    return max;
  }

  function randomFlat(n, size) {
    // Grow a connected blob on one layer.
    const cells = [{ x: NB.randomInt(0, size - 1), z: NB.randomInt(0, size - 1) }];
    const has = (x, z) => cells.some((c) => c.x === x && c.z === z);
    let guard = 0;
    while (cells.length < n && guard < 400) {
      guard += 1;
      const from = NB.pick(cells);
      const [dx, dz] = NB.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const x = from.x + dx;
      const z = from.z + dz;
      if (x < 0 || z < 0 || x >= size || z >= size || has(x, z)) continue;
      cells.push({ x, z });
    }
    const minX = Math.min(...cells.map((c) => c.x));
    const minZ = Math.min(...cells.map((c) => c.z));
    return cells.map((c) => ({ x: c.x - minX, y: 0, z: c.z - minZ }));
  }

  /** Level 2: shapes where every cube can be seen. */
  function visibleShape(index) {
    const type = ["wall", "flat", "tower", "wall", "flat", "steps"][index % 6];
    let cells;
    if (type === "tower") {
      const h = NB.randomInt(3, 6);
      cells = cellsFromHeights([[h]]);
    } else if (type === "flat") {
      cells = randomFlat(NB.randomInt(3, 7), 3);
    } else if (type === "steps") {
      const w = NB.randomInt(3, 4);
      const up = Math.random() < 0.5;
      cells = cellsFromHeights(Array.from({ length: w }, (_, i) => [up ? i + 1 : w - i]));
    } else {
      const w = NB.randomInt(2, 4);
      let heights;
      let total;
      do {
        heights = Array.from({ length: w }, () => [NB.randomInt(1, 3)]);
        total = heights.reduce((s, r) => s + r[0], 0);
      } while (total < 3 || total > 10);
      cells = cellsFromHeights(heights);
    }
    return cells;
  }

  /** Level 3: deeper shapes where some cubes hide behind or underneath. */
  function hiddenShape(index) {
    const specials = [
      [[2, 2], [2, 2]], // 8 – a cube!
      [[2, 1], [1, 1]], // 5
      [[3, 2, 1], [3, 2, 1]], // 12 – big steps
      [[2, 2], [1, 1]], // 6
      [[1, 1, 1], [2, 2, 2]], // 9
      [[3, 1], [1, 1]], // 6 – tall corner
      [[2, 1], [2, 1]], // 6
      [[2, 2, 2], [1, 1, 1]], // 9
    ];
    if (index === 0) return cellsFromHeights(NB.pick([specials[1], specials[3], specials[6]]));
    if (Math.random() < 0.45) return cellsFromHeights(NB.pick(specials));
    let heights;
    let total;
    let guard = 0;
    do {
      guard += 1;
      const w = NB.randomInt(2, 3);
      const d = 2;
      heights = Array.from({ length: w }, () => Array.from({ length: d }, () => NB.randomInt(1, 3)));
      total = heights.flat().reduce((s, h) => s + h, 0);
    } while ((total < 4 || total > 12 || !heights.flat().some((h) => h >= 2)) && guard < 200);
    return cellsFromHeights(heights);
  }

  function missionShape() {
    const n = NB.randomInt(3, 6);
    let cells;
    if (Math.random() < 0.5) {
      cells = randomFlat(n, 3);
    } else {
      // A small "house": a flat base with a bit stacked on top.
      const base = randomFlat(Math.max(2, n - NB.randomInt(1, 2)), 3);
      cells = base.slice();
      const extra = n - base.length;
      NB.shuffle(base.slice()).slice(0, extra).forEach((c) => cells.push({ x: c.x, y: 1, z: c.z }));
    }
    return cells;
  }

  /* ------------------------------------------------------------------ HUD */

  function renderDots() {
    ui.dots.innerHTML = "";
    if (state.mode === "free") return;
    const total = ROUND[state.level];
    for (let i = 0; i < total; i += 1) {
      const result = state.results[i];
      const dot = NB.el("span", "quiz-dot");
      if (result === "first") dot.classList.add("is-gold");
      if (result === "later") dot.classList.add("is-silver");
      if (i === state.index && result === undefined) dot.classList.add("is-current");
      ui.dots.appendChild(dot);
    }
  }

  function setFriend(id, mood = "happy") {
    state.friend = id;
    NB.setFriendMood(ui.friend, id, mood);
  }

  function setCounter(count, target) {
    ui.counter.hidden = false;
    ui.counter.innerHTML = target ? `<b>${count}</b><span>/ ${target}</span>` : `<b>${count}</b>`;
    const color = count >= 1 && count <= 10 ? NB.BLOCK_COLORS[count] : "#ffffff";
    ui.counter.style.setProperty("--c", color);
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
      ui.hint.hidden = true;
    }, ms);
  }

  function stageCenter() {
    const rect = ui.stage.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.4 };
  }

  /* ------------------------------------------------------------------ build level */

  const BUILD_LINES = [
    (f, n) => ({ text: `Help ${f} build a lookout with ${n} cubes!`, say: `Help ${f} build a lookout with ${n} cubes! Tap the grass to add a cube.` }),
    (f, n) => ({ text: `${f} needs ${n} cubes for a rescue tower!`, say: `${f} needs ${n} cubes for a rescue tower!` }),
    (f, n) => ({ text: `Build a pup house with ${n} cubes!`, say: `Can you build a pup house for ${f}? Use ${n} cubes!` }),
  ];

  function startBuildMission() {
    clearScene();
    state.mode = "build";
    state.boardSize = 4;
    state.maxHeight = 4;
    state.offsetX = -(state.boardSize - 1) / 2;
    state.offsetZ = -(state.boardSize - 1) / 2;
    makeBoard(state.boardSize);
    view.center.set(0, 0.6, 0);
    if (state.index === 0) view.el = view.elTarget = defaultElevation();
    fitCamera();

    const friend = NB.PUPS[state.index % NB.PUPS.length];
    const name = NB.friendName(friend);
    setFriend(friend);
    const fillShape = state.index % 2 === 0;
    if (fillShape) {
      const shape = missionShape();
      const dims = dimsOf(shape);
      const ox = Math.floor((state.boardSize - dims.x) / 2);
      const oz = Math.floor((state.boardSize - dims.z) / 2);
      shape.forEach((c) => addGhost(c.x + ox, c.y, c.z + oz));
      state.question = { kind: "fill", target: shape.length, color: null };
      ui.prompt.textContent = `Fill the see-through shape for ${name}!`;
      state.question.say = `${name} needs this shape! Tap the see-through cubes to fill it.`;
    } else {
      const target = NB.randomInt(state.index < 2 ? 3 : 4, 8);
      const line = NB.pick(BUILD_LINES)(name, target);
      state.question = { kind: "count", target, say: line.say };
      ui.prompt.textContent = line.text;
    }
    state.tries = 0;
    setCounter(0, state.question.target);
    renderDots();
    state.interactive = true;
    NB.speak(state.question.say);
    if (state.index === 0) later(() => showHint("Tap to add a cube · Drag to turn"), 600);
  }

  function buildAt(x, z) {
    const q = state.question;
    const y = columnHeight(x, z);
    if (y >= state.maxHeight) {
      NB.sfx.boing();
      showHint("That's tall enough!", 1600);
      return;
    }
    const cellKey = key(x, y, z);
    if (state.mode === "build" && q.kind === "fill" && !state.ghosts.has(cellKey)) {
      // Wrong spot: show it, then pop it away.
      const mesh = addCube(x, y, z, "#FF6B6B", { track: false });
      mesh.userData.oops = true;
      state.mistakes += 1;
      state.tries += 1;
      NB.sfx.wrong();
      NB.speak("Oops! Only in the see-through spots.");
      later(() => {
        animations.push({
          mesh,
          type: "shrink",
          start: performance.now(),
          duration: 200,
          done() {
            mesh.removeFromParent();
            mesh.material.dispose();
          },
        });
      }, 520);
      return;
    }
    addCube(x, y, z, "#ffffff");
    const ghost = state.ghosts.get(cellKey);
    if (ghost) {
      ghost.removeFromParent();
      state.ghosts.delete(cellKey);
    }
    recolorByCount();
    updateFace();
    const count = state.cubes.size;
    NB.sfx.note(Math.min(count, 12));
    NB.speak(String(count), { rate: 1.1 });

    if (state.mode === "free") {
      setCounter(count);
      celebrateShape();
      return;
    }
    setCounter(count, q.target);
    const done = q.kind === "fill" ? state.ghosts.size === 0 : count === q.target;
    if (done) missionComplete();
  }

  function takeAwayAt(x, z) {
    const top = columnHeight(x, z) - 1;
    if (top < 0) return;
    removeCube(key(x, top, z));
    NB.sfx.poof();
    recolorByCount();
    updateFace();
    const count = state.cubes.size;
    setCounter(count);
    if (count > 0) NB.speak(String(count), { rate: 1.1 });
  }

  function missionComplete() {
    state.interactive = false;
    const first = state.tries === 0;
    state.results[state.index] = first ? "first" : "later";
    renderDots();
    const n = state.cubes.size;
    setFriend(state.friend, "cheer");
    NB.sfx.correct();
    const c = stageCenter();
    NB.confetti(c.x, c.y, { count: 36, power: 1 });
    NB.speak(`${NB.pick(NB.PRAISE)} You built ${n}! Thank you!`);
    animations.push({ type: "spin", start: performance.now(), duration: 1300, from: view.az });
    later(() => {
      state.index += 1;
      if (state.index >= ROUND[1]) {
        finish();
      } else {
        startBuildMission();
      }
    }, 2300);
  }

  /* ------------------------------------------------------------------ free build */

  function startFree() {
    clearScene();
    state.mode = "free";
    state.boardSize = 5;
    state.maxHeight = 6;
    state.offsetX = -(state.boardSize - 1) / 2;
    state.offsetZ = -(state.boardSize - 1) / 2;
    state.celebrated.clear();
    makeBoard(state.boardSize);
    view.center.set(0, 0.8, 0);
    view.el = view.elTarget = defaultElevation();
    fitCamera();
    setFriend(NB.pick(NB.PUPS));
    ui.prompt.textContent = "Free build! Make anything you like";
    setCounter(0);
    renderDots();
    state.interactive = true;
    setTool("add");
    NB.speak("Free build! Tap to add cubes. Can you make a cube shape?");
    later(() => showHint("Tap to add · Drag to turn", 3000), 500);
  }

  function celebrateShape() {
    const cells = [...state.cubes.values()].map((m) => m.userData.cell);
    const n = cells.length;
    if (n < 4) return;
    const min = { x: Infinity, y: Infinity, z: Infinity };
    const max = { x: -Infinity, y: -Infinity, z: -Infinity };
    cells.forEach((c) => {
      ["x", "y", "z"].forEach((axis) => {
        min[axis] = Math.min(min[axis], c[axis]);
        max[axis] = Math.max(max[axis], c[axis]);
      });
    });
    const dx = max.x - min.x + 1;
    const dy = max.y - min.y + 1;
    const dz = max.z - min.z + 1;
    if (dx * dy * dz !== n) return;
    let message = null;
    let say = null;
    if (dx === dy && dy === dz && dx >= 2) {
      message = `A cube! ${dx} × ${dx} × ${dx} = ${n}`;
      say = `Wow! You made a cube! ${dx} by ${dx} by ${dx} makes ${n}!`;
    } else if (dy === 1 && dx === dz && dx >= 2) {
      message = `A square! ${dx} × ${dx} = ${n}`;
      say = `A square! ${dx} rows of ${dx} makes ${n}!`;
    } else if (dx >= 2 && dy >= 2 && dz >= 2) {
      message = `A box of ${n}!`;
      say = `What a box! ${n} cubes!`;
    }
    if (!message) return;
    const signature = [dx, dy, dz].sort().join("x");
    if (state.celebrated.has(signature)) return;
    state.celebrated.add(signature);
    later(() => {
      NB.toast(`<strong>${message}</strong>`, 2600);
      NB.speak(say);
      NB.sfx.fanfare();
      setFriend(state.friend, "cheer");
      const c = stageCenter();
      NB.confetti(c.x, c.y, { count: 44, power: 1.1 });
      NB.awardBonus("cubes");
    }, 350);
  }

  function setTool(tool) {
    state.tool = tool;
    ui.tools.querySelectorAll("[data-tool]").forEach((button) => {
      button.classList.toggle("is-on", button.dataset.tool === tool);
    });
  }

  /* ------------------------------------------------------------------ count levels */

  function startCountQuestion() {
    clearScene();
    state.mode = "count";
    const cells = state.level === 2 ? visibleShape(state.index) : hiddenShape(state.index);
    const dims = dimsOf(cells);
    state.offsetX = -(dims.x - 1) / 2;
    state.offsetZ = -(dims.z - 1) / 2;
    makeDisc(Math.max(dims.x, dims.z) * 0.72 + 1);
    const color = NB.pick(COUNT_COLORS);
    cells
      .slice()
      .sort((a, b) => a.y - b.y)
      .forEach((c, i) => addCube(c.x, c.y, c.z, color, { animate: "pop", delay: i * 25 }));
    updateFace();
    const answer = cells.length;
    state.question = { answer, dims, cells };
    view.center.set(0, dims.y / 2, 0);
    view.azTarget = view.az = 0.75 + (Math.random() < 0.5 ? 0 : -1.5);
    view.elTarget = view.el = state.level === 3 ? 0.42 : 0.55;
    fitCamera();

    const friend = NB.PUPS[state.index % NB.PUPS.length];
    setFriend(friend, "think");
    const name = NB.friendName(friend);
    const hiding = state.level === 3;
    ui.prompt.textContent = hiding ? "How many cubes? Some are hiding!" : "How many cubes?";
    state.question.say = hiding
      ? `Some cubes are hiding! Turn it around to look. How many cubes?`
      : `${name} wants to know. How many cubes?`;
    state.tries = 0;
    renderDots();
    ui.counter.hidden = true;

    ui.choices.innerHTML = "";
    NB.makeChoices(answer, 3, { min: 1, max: 16, spread: hiding ? 2 : 2 }).forEach((value) => {
      const button = NB.el("button", "choice-button", value);
      button.type = "button";
      button.dataset.choice = String(value);
      ui.choices.appendChild(button);
    });
    state.interactive = true;
    NB.speak(state.question.say);
    if (state.index === 0) later(() => showHint("Drag to turn it around!"), 700);
  }

  function handleChoice(event) {
    const button = event.target.closest("[data-choice]");
    if (!button || !state.active || state.mode !== "count" || !state.interactive || button.disabled) return;
    NB.audio();
    const value = Number(button.dataset.choice);
    if (value === state.question.answer) {
      state.interactive = false;
      const first = state.tries === 0;
      if (first) state.firstTry += 1;
      state.results[state.index] = first ? "first" : "later";
      button.classList.add("is-correct");
      ui.choices.querySelectorAll("button").forEach((b) => {
        b.disabled = true;
      });
      NB.sfx.correct();
      const c = NB.centerOf(button);
      NB.confetti(c.x, c.y, { count: first ? 30 : 18, power: 0.8 });
      setFriend(state.friend, "cheer");
      renderDots();
      countAlong(() => {
        state.index += 1;
        if (state.index >= ROUND[state.level]) {
          finish();
        } else {
          startCountQuestion();
        }
      });
    } else {
      state.tries += 1;
      button.classList.add("is-wrong");
      button.disabled = true;
      NB.sfx.wrong();
      NB.speak(state.level === 3 ? "Try again! Turn it around to find the hiding cubes." : "Try again! Count each cube.");
      // Help: give the model a quarter turn.
      view.azTarget += Math.PI / 2;
    }
  }

  /** X-ray the model and count every cube out loud, one by one. */
  function countAlong(done) {
    setXray(true);
    const cubes = [...state.cubes.values()].sort((a, b) => {
      const p = a.userData.cell;
      const q = b.userData.cell;
      return p.y - q.y || q.z - p.z || p.x - q.x;
    });
    const step = Math.min(520, 4200 / cubes.length);
    cubes.forEach((mesh, i) => {
      later(() => {
        const label = NB.el("div", "cube-label", i + 1);
        label.style.setProperty("--c", COUNT_COLORS[i % COUNT_COLORS.length]);
        label.userData = mesh;
        ui.labels.appendChild(label);
        mesh.userData.label = label;
        animations.push({ mesh, type: "bump", start: performance.now(), duration: 260 });
        NB.sfx.note(i + 1);
        NB.speak(String(i + 1), { rate: 1.2 });
      }, 250 + i * step);
    });
    later(() => {
      NB.speak(`${cubes.length} cubes! ${NB.pick(NB.PRAISE)}`);
    }, 450 + cubes.length * step);
    later(done, 1900 + cubes.length * step);
  }

  function updateLabels() {
    if (!ui.labels.children.length) return;
    const rect = ui.stage.getBoundingClientRect();
    const v = new THREE.Vector3();
    [...ui.labels.children].forEach((label) => {
      const mesh = label.userData;
      if (!mesh) return;
      v.copy(mesh.position).project(three.camera);
      label.style.left = `${((v.x + 1) / 2) * rect.width}px`;
      label.style.top = `${((1 - v.y) / 2) * rect.height}px`;
    });
  }

  /* ------------------------------------------------------------------ loop */

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function runAnimations(now) {
    for (let i = animations.length - 1; i >= 0; i -= 1) {
      const a = animations[i];
      const t = NB.clamp((now - a.start) / a.duration, 0, 1);
      if (now < a.start) continue;
      if (a.type === "drop") {
        const e = 1 - Math.pow(1 - t, 3);
        a.mesh.position.y = a.from + (a.to - a.from) * e;
        if (t >= 1) NB.sfx.drop();
      } else if (a.type === "pop") {
        a.mesh.scale.setScalar(Math.max(0.001, easeOutBack(t)));
      } else if (a.type === "shrink") {
        a.mesh.scale.setScalar(Math.max(0.001, 1 - t));
      } else if (a.type === "bump") {
        a.mesh.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.18);
      } else if (a.type === "spin") {
        view.azTarget = a.from + t * Math.PI * 2 * 0.25;
      }
      if (t >= 1) {
        animations.splice(i, 1);
        a.done?.();
      }
    }
  }

  function frame(now) {
    if (!state.active || !three) return;
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (lastTime || now)) / 1000);
    lastTime = now;
    const k = 1 - Math.pow(0.0015, dt);
    view.az += (view.azTarget - view.az) * k;
    view.el += (view.elTarget - view.el) * k;
    runAnimations(now);
    placeCamera();
    three.renderer.render(three.scene, three.camera);
    updateLabels();
  }

  /* ------------------------------------------------------------------ input */

  function cellFromHit(hit) {
    const object = hit.object;
    if (object === three.floorTarget) {
      const x = Math.round(hit.point.x - state.offsetX);
      const z = Math.round(hit.point.z - state.offsetZ);
      if (x < 0 || z < 0 || x >= state.boardSize || z >= state.boardSize) return null;
      return { x, z, cube: null };
    }
    const cell = object.userData.cell;
    if (!cell) return null;
    if (object.parent === three.ghostGroup) return { x: cell.x, z: cell.z, cube: null };
    const normal = hit.face?.normal;
    if (state.tool === "remove") return { x: cell.x, z: cell.z, cube: cell };
    if (!normal || normal.y > 0.5) return { x: cell.x, z: cell.z, cube: cell };
    if (normal.y < -0.5) return null;
    const x = cell.x + Math.round(normal.x);
    const z = cell.z + Math.round(normal.z);
    if (x < 0 || z < 0 || x >= state.boardSize || z >= state.boardSize) return "edge";
    return { x, z, cube: cell };
  }

  /** Fast taps: aim at where falling cubes will land, not where they are mid-drop. */
  function withSettledCubes(fn) {
    const moved = [];
    animations.forEach((a) => {
      if (a.type === "drop" && a.mesh.position.y !== a.to) {
        moved.push([a.mesh, a.mesh.position.y]);
        a.mesh.position.y = a.to;
        a.mesh.updateMatrixWorld();
      }
    });
    try {
      return fn();
    } finally {
      moved.forEach(([mesh, y]) => {
        mesh.position.y = y;
        mesh.updateMatrixWorld();
      });
    }
  }

  function handleTap(event) {
    if (!state.interactive || state.mode === "count" || !three) return;
    const rect = ui.canvas.getBoundingClientRect();
    three.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    three.raycaster.setFromCamera(three.ndc, three.camera);
    const targets = [...state.cubes.values()];
    if (state.tool === "add") targets.push(...state.ghosts.values());
    if (three.floorTarget) targets.push(three.floorTarget);
    const hit = withSettledCubes(() => three.raycaster.intersectObjects(targets, false)[0]);
    if (!hit) return;
    const spot = cellFromHit(hit);
    if (spot === "edge") {
      NB.sfx.boing();
      return;
    }
    if (!spot) return;
    NB.audio();
    if (state.tool === "remove") {
      if (spot.cube) takeAwayAt(spot.x, spot.z);
    } else {
      buildAt(spot.x, spot.z);
    }
  }

  ui.canvas.addEventListener("pointerdown", (event) => {
    if (pointer || !state.active) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, az: view.azTarget, el: view.elTarget };
    try {
      ui.canvas.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  });

  ui.canvas.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) > 9) pointer.moved = true;
    if (pointer.moved) {
      view.azTarget = pointer.az - dx * 0.011;
      view.elTarget = NB.clamp(pointer.el + dy * 0.007, MIN_ELEVATION, MAX_ELEVATION);
      view.az = view.azTarget;
      view.el = view.elTarget;
    }
  });

  function endPointer(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const tapped = !pointer.moved && event.type === "pointerup";
    pointer = null;
    if (tapped) handleTap(event);
  }

  ui.canvas.addEventListener("pointerup", endPointer);
  ui.canvas.addEventListener("pointercancel", endPointer);

  ui.turnLeft.addEventListener("click", () => {
    NB.sfx.tap();
    view.azTarget -= Math.PI / 2;
  });
  ui.turnRight.addEventListener("click", () => {
    NB.sfx.tap();
    view.azTarget += Math.PI / 2;
  });
  ui.tools.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tool]");
    if (!button) return;
    NB.sfx.tap();
    setTool(button.dataset.tool);
  });
  ui.choices.addEventListener("click", handleChoice);
  ui.speak.addEventListener("click", () => {
    if (state.question?.say) NB.speak(state.question.say);
    else if (state.mode === "free") NB.speak("Tap to add cubes. Can you make a cube shape?");
  });

  /* ------------------------------------------------------------------ game flow */

  function finish() {
    state.interactive = false;
    let stars;
    let detail;
    if (state.level === 1) {
      stars = state.mistakes <= 1 ? 3 : state.mistakes <= 4 ? 2 : 1;
      detail = `You helped the pups with ${ROUND[1]} builds!`;
    } else {
      const total = ROUND[state.level];
      stars = state.firstTry >= total ? 3 : state.firstTry >= total - 2 ? 2 : 1;
      detail = `${state.firstTry} of ${total} counted right on the first try.`;
    }
    NB.finishGame({ id: "cubes", level: state.level, stars, detail });
  }

  async function start(level) {
    stop();
    state.active = true;
    state.session += 1;
    const session = state.session;
    state.level = level;
    state.index = 0;
    state.results = [];
    state.mistakes = 0;
    state.firstTry = 0;
    state.interactive = false;
    state.question = null;
    const free = level === 4;
    state.mode = free ? "free" : level === 1 ? "build" : "count";
    ui.screen.dataset.mode = state.mode;
    ui.choices.innerHTML = "";
    ui.choices.hidden = state.mode !== "count";
    ui.tools.hidden = state.mode !== "free";
    ui.counter.hidden = true;
    ui.hint.hidden = true;
    ui.prompt.textContent = "Getting the cubes ready…";
    ui.dots.innerHTML = "";
    setFriend(NB.PUPS[0]);
    NB.showScreen("cubes");

    ui.loading.hidden = false;
    ui.loading.textContent = "Loading 3D cubes…";
    try {
      await loadThree();
    } catch {
      if (state.session !== session) return;
      ui.loading.textContent = "Oops! The 3D cubes could not load. Check the internet and try again.";
      return;
    }
    if (!state.active || state.session !== session) return;
    try {
      setupThree();
    } catch {
      ui.loading.textContent = "Sorry, this device can't show 3D cubes.";
      return;
    }
    ui.loading.hidden = true;
    view.az = view.azTarget = 0.7;
    view.el = view.elTarget = 0.62;
    requestAnimationFrame(() => {
      if (!state.active || state.session !== session) return;
      resizeRenderer();
      if (state.mode === "free") startFree();
      else if (state.mode === "build") startBuildMission();
      else startCountQuestion();
      fitCamera();
      lastTime = 0;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(frame);
    });
  }

  function stop() {
    state.active = false;
    state.interactive = false;
    state.timers.forEach((id) => window.clearTimeout(id));
    state.timers = [];
    cancelAnimationFrame(rafId);
    pointer = null;
    if (three) clearScene();
  }

  function reset() {
    if (!state.active || !state.interactive) return;
    NB.sfx.poof();
    if (state.mode === "free") {
      startFree();
      return;
    }
    if (state.mode !== "build") return;
    // Clear this mission's cubes; in "fill" missions the see-through spots come back.
    [...state.cubes.entries()].forEach(([cellKey, mesh]) => {
      const cell = mesh.userData.cell;
      removeCube(cellKey);
      if (state.question.kind === "fill") addGhost(cell.x, cell.y, cell.z);
    });
    updateFace();
    setCounter(0, state.question.target);
  }

  NB.registerGame("cubes", {
    start,
    stop,
    reset,
    canReset: (level) => level === 1 || level === 4,
  });

  // Expose a little for testing: state and where a grid cell appears on screen.
  NB.cubes = {
    state,
    view,
    probe(clientX, clientY) {
      const rect = ui.canvas.getBoundingClientRect();
      three.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      three.raycaster.setFromCamera(three.ndc, three.camera);
      const targets = [...state.cubes.values(), ...state.ghosts.values()];
      if (three.floorTarget) targets.push(three.floorTarget);
      return three.raycaster.intersectObjects(targets, false).slice(0, 3).map((h) => ({
        floor: h.object === three.floorTarget,
        cell: h.object.userData.cell,
        normal: h.face && h.face.normal.toArray(),
        point: h.point.toArray().map((n) => +n.toFixed(2)),
      }));
    },
    screenOf(x, y, z) {
      if (!three) return null;
      const p = worldOf(x, y, z);
      const v = new THREE.Vector3(p.x, p.y, p.z).project(three.camera);
      const r = ui.stage.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
  };
})();
