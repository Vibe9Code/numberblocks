/*
 * Build Lab (free stacking) and Number Rush (build the target before time runs out).
 * Ported from the original app.js, with fixes:
 *  - you can always go back to the game menu (Home button)
 *  - the target number is locked in the tray on every difficulty, not just Easy
 *  - blocks can be put away by dropping them on the tray
 *  - tapping a tray block adds it; tapping a block says its number
 *  - blocks also join when dropped underneath another block
 *  - the timer pauses while the app is in the background
 */
(() => {
  "use strict";

  const NB = window.NB;
  const BUILD_TRAY = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const RUSH_ROUND = 5;
  const RUSH_CONFIGS = {
    1: { key: "easy", label: "Easy", minTarget: 2, maxTarget: 10, duration: 60, trayValues: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], combineMax: 10 },
    2: { key: "normal", label: "Normal", minTarget: 11, maxTarget: 99, duration: 90, trayValues: [1, 2, 3, 4, 5, 10, 20, 30, 40, 50], combineMax: 200 },
    3: { key: "hard", label: "Hard", minTarget: 100, maxTarget: 200, duration: 120, trayValues: [1, 2, 3, 4, 5, 10, 20, 30, 40, 50], combineMax: 200 },
  };
  const TAP_DISTANCE = 8;
  const TAP_TIME = 350;

  const screen = document.querySelector("#stackScreen");
  const sandbox = document.querySelector("#sandbox");
  const tray = document.querySelector("#tray");
  const trayLane = document.querySelector("#trayLane");
  const challengeHud = document.querySelector("#challengeHud");
  const targetBubble = document.querySelector("#targetBubble");
  const timerFill = document.querySelector("#timerFill");
  const rushProgress = document.querySelector("#rushProgress");
  const buildCollection = document.querySelector("#buildCollection");

  const blocks = [];
  const elements = new Map();
  const state = {
    running: false,
    mode: "build",
    level: 1,
    target: null,
    challengeActive: false,
    remaining: 0,
    timeLimit: 0,
    lastFrame: 0,
    timerFrame: 0,
    lastTickSecond: null,
    targetIndex: 0,
    results: [],
    history: [],
    trayValues: [...BUILD_TRAY],
    timers: [],
  };

  let drag = null;
  let nextId = 1;
  let topZ = 5;
  let unit = 60;
  let resizeFrame = 0;

  /* ------------------------------------------------------------------ helpers */

  function later(fn, ms) {
    const id = window.setTimeout(() => {
      state.timers = state.timers.filter((timer) => timer !== id);
      fn();
    }, ms);
    state.timers.push(id);
    return id;
  }

  function clearLater() {
    state.timers.forEach((id) => window.clearTimeout(id));
    state.timers = [];
  }

  function rushConfig() {
    return RUSH_CONFIGS[state.level] || RUSH_CONFIGS[1];
  }

  function compactTen() {
    return state.mode === "rush" && state.level >= 2;
  }

  function metricsFor(value, overrideUnit) {
    return NB.getMetrics(value, overrideUnit ?? unit, { compactTen: compactTen() });
  }

  function badgeSpace() {
    return Math.round(unit * 0.62);
  }

  function snapThreshold() {
    return Math.max(30, unit * 0.78);
  }

  function getBlock(id) {
    return blocks.find((block) => block.id === id) || null;
  }

  /* ------------------------------------------------------------------ layout */

  function configureUnit() {
    const height = sandbox.clientHeight || 420;
    const preferred = height <= 300 ? 36 : height <= 440 ? 46 : 60;
    // Ten blocks tall plus room for the number badge must fit.
    const fitTen = Math.floor((height - 10) / 10.7);
    unit = NB.clamp(Math.min(preferred, fitTen), 18, 60);
    screen.style.setProperty("--unit", `${unit}px`);
  }

  function clampToSandbox(x, y, width, height) {
    const maxX = Math.max(0, sandbox.clientWidth - width);
    const minY = Math.min(badgeSpace(), Math.max(0, sandbox.clientHeight - height));
    const maxY = Math.max(minY, sandbox.clientHeight - height);
    return { x: NB.clamp(x, 0, maxX), y: NB.clamp(y, minY, maxY) };
  }

  function applyPosition(block) {
    const element = elements.get(block.id);
    if (!element) return;
    element.style.transform = `translate3d(${block.x}px, ${block.y}px, 0)`;
  }

  function setBlockPosition(block, x, y, shouldClamp = true) {
    const position = shouldClamp ? clampToSandbox(x, y, block.width, block.height) : { x, y };
    block.x = position.x;
    block.y = position.y;
    applyPosition(block);
  }

  function pointInSandbox(event) {
    const rect = sandbox.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function isOverTray(event) {
    const rect = tray.getBoundingClientRect();
    return event.clientY >= rect.top && event.clientX >= rect.left && event.clientX <= rect.right;
  }

  /* ------------------------------------------------------------------ tray */

  function isTrayValueBlocked(value) {
    // Fix: previously only Easy hid the target, so Normal targets like 30 could be dragged straight in.
    return state.mode === "rush" && state.challengeActive && state.target === value;
  }

  function renderTray() {
    trayLane.innerHTML = "";
    const values = state.trayValues;
    const laneWidth = trayLane.clientWidth || 720;
    const laneHeight = trayLane.clientHeight || 110;
    const columns = laneWidth < 560 ? Math.min(5, values.length) : values.length;
    const rows = Math.ceil(values.length / columns);
    const gap = laneWidth < 560 ? 8 : 10;
    // Cells never grow past 76px wide (see .tray-lane in styles.css).
    const cellWidth = Math.min(76, Math.max(36, Math.floor((laneWidth - gap * (columns - 1)) / columns)));
    const cellHeight = Math.max(42, Math.floor((laneHeight - gap * (rows - 1)) / rows));
    const topPad = cellHeight < 70 ? 20 : 24;
    const visualWidth = Math.max(20, cellWidth - 18);
    const visualHeight = Math.max(16, cellHeight - topPad - 14);
    trayLane.style.setProperty("--tray-columns", String(columns));

    for (const value of values) {
      const shape = NB.getShape(value, { compactTen: compactTen() });
      const previewUnit = Math.max(4, Math.min(unit, Math.floor(visualWidth / shape.columns), Math.floor(visualHeight / shape.rows)));
      const source = NB.el("button", "tray-source");
      const blocked = isTrayValueBlocked(value);
      source.type = "button";
      source.dataset.value = String(value);
      source.disabled = blocked;
      source.style.setProperty("--source-color", NB.colorFor(value));
      source.setAttribute("aria-label", blocked ? `Build ${value} from other blocks` : `Add block ${value}`);
      source.appendChild(NB.createBlock(value, { preview: true, unit: previewUnit, compactTen: compactTen() }));
      if (blocked) {
        const lock = NB.el("span", "tray-lock", "?");
        source.appendChild(lock);
      }
      trayLane.appendChild(source);
    }
  }

  /* ------------------------------------------------------------------ blocks */

  function spawnBlock(value, x, y, options = {}) {
    const metrics = metricsFor(value);
    const id = `block-${nextId}`;
    nextId += 1;
    const element = NB.createBlock(value, { id, unit, compactTen: compactTen(), badge: true });
    element.style.zIndex = String(topZ);
    topZ += 1;
    sandbox.appendChild(element);

    const block = { id, value, x: 0, y: 0, width: metrics.width, height: metrics.height };
    blocks.push(block);
    elements.set(id, element);
    setBlockPosition(block, x, y);

    if (options.celebrate) {
      element.classList.add("is-born");
      window.setTimeout(() => element.classList.remove("is-born"), 420);
    }
    return block;
  }

  function removeBlock(id, { poof = false } = {}) {
    const index = blocks.findIndex((block) => block.id === id);
    if (index >= 0) blocks.splice(index, 1);
    const element = elements.get(id);
    if (!element) return;
    elements.delete(id);
    if (poof) {
      element.classList.add("is-poofing");
      window.setTimeout(() => element.remove(), 260);
    } else {
      element.remove();
    }
  }

  function clearBlocks() {
    for (const element of elements.values()) element.remove();
    blocks.splice(0, blocks.length);
    elements.clear();
    nextId = 1;
    topZ = 5;
  }

  /** A free spot along the floor for a block added by tapping the tray. */
  function findFloorSpot(width, height, preferredX) {
    const floorY = sandbox.clientHeight - height;
    const maxX = Math.max(0, sandbox.clientWidth - width);
    const candidates = [preferredX];
    for (let offset = width + 12; offset < sandbox.clientWidth; offset += width + 12) {
      candidates.push(preferredX + offset, preferredX - offset);
    }
    for (const candidate of candidates) {
      const x = NB.clamp(candidate, 0, maxX);
      const overlaps = blocks.some((block) => x < block.x + block.width + 6 && x + width + 6 > block.x && block.y + block.height > floorY - 4);
      if (!overlaps) return { x, y: floorY };
    }
    return { x: NB.clamp(preferredX, 0, maxX), y: floorY };
  }

  /* ------------------------------------------------------------------ dragging */

  function beginDrag(event, block, options = {}) {
    const element = elements.get(block.id);
    if (!element) return;
    event.preventDefault();
    NB.audio();
    element.classList.remove("is-returning", "is-snapping", "is-rejected");
    element.classList.add("is-dragging");
    element.style.zIndex = String(topZ);
    topZ += 1;

    const point = pointInSandbox(event);
    drag = {
      pointerId: event.pointerId,
      blockId: block.id,
      fromTray: Boolean(options.fromTray),
      startX: block.x,
      startY: block.y,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startTime: performance.now(),
      moved: false,
      offsetX: options.offsetX ?? point.x - block.x,
      offsetY: options.offsetY ?? point.y - block.y,
    };

    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Window-level listeners keep the drag alive where capture is refused.
    }
    if (!drag.fromTray) NB.sfx.pick();
  }

  function handleTrayPointerDown(event) {
    if (!state.running) return;
    const source = event.target.closest(".tray-source");
    if (!source || source.disabled || drag) return;
    const value = Number(source.dataset.value);
    const metrics = metricsFor(value);
    const point = pointInSandbox(event);
    const block = spawnBlock(value, point.x - metrics.width / 2, point.y - metrics.height / 2);
    NB.sfx.note(value);
    beginDrag(event, block, {
      fromTray: true,
      offsetX: metrics.width / 2,
      offsetY: Math.min(metrics.height / 2, metrics.height - 8),
    });
  }

  function handleSandboxPointerDown(event) {
    if (!state.running || drag) return;
    const element = event.target.closest(".numberblock");
    if (!element || element.classList.contains("preview") || element.classList.contains("is-poofing")) return;
    const block = getBlock(element.dataset.id);
    if (block) beginDrag(event, block);
  }

  function handlePointerMove(event) {
    if (!drag) return;
    event.preventDefault();
    if (event.pointerId !== drag.pointerId) return;
    const block = getBlock(drag.blockId);
    if (!block) return;

    if (!drag.moved && Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY) > TAP_DISTANCE) {
      drag.moved = true;
      screen.classList.add("is-dragging-block");
    }
    if (!drag.moved) return;

    const point = pointInSandbox(event);
    setBlockPosition(block, point.x - drag.offsetX, point.y - drag.offsetY);
    tray.classList.toggle("is-trash-hot", isOverTray(event));
  }

  function handlePointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const current = drag;
    drag = null;
    screen.classList.remove("is-dragging-block");
    tray.classList.remove("is-trash-hot");

    const block = getBlock(current.blockId);
    if (!block) return;
    const element = elements.get(block.id);
    if (element) {
      element.classList.remove("is-dragging");
      try {
        element.releasePointerCapture(event.pointerId);
      } catch {
        // Already released.
      }
    }

    const isTap = !current.moved && performance.now() - current.startTime < TAP_TIME * 2;

    if (current.fromTray && isTap) {
      // Tapping a tray block drops it onto the floor.
      const pointerX = event.clientX - sandbox.getBoundingClientRect().left - block.width / 2;
      const spot = findFloorSpot(block.width, block.height, pointerX);
      element.classList.add("is-born");
      window.setTimeout(() => element.classList.remove("is-born"), 420);
      setBlockPosition(block, spot.x, spot.y);
      NB.speak(block.value);
      settleDrop(block, current);
      return;
    }

    if (!current.fromTray && isTap) {
      sayBlock(block);
      return;
    }

    if (event.type !== "pointercancel" && isOverTray(event)) {
      putAway(block);
      return;
    }

    if (event.type === "pointercancel" && current.fromTray && !current.moved) {
      removeBlock(block.id);
      return;
    }

    settleDrop(block, current);
  }

  function sayBlock(block) {
    const element = elements.get(block.id);
    NB.cheer(element);
    NB.sfx.note(block.value);
    NB.speak(block.value);
  }

  function putAway(block) {
    const element = elements.get(block.id);
    if (element) {
      const center = NB.centerOf(element);
      NB.sparkle(center.x, center.y, 8);
    }
    NB.sfx.poof();
    removeBlock(block.id, { poof: true });
  }

  /* ------------------------------------------------------------------ snapping & joining */

  function findSnap(dragged) {
    const threshold = snapThreshold();
    const draggedCenterX = dragged.x + dragged.width / 2;
    const draggedCenterY = dragged.y + dragged.height / 2;
    let best = null;
    let bestScore = Number.POSITIVE_INFINITY;

    const consider = (score, match) => {
      if (score < bestScore) {
        bestScore = score;
        best = match;
      }
    };

    for (const target of blocks) {
      if (target.id === dragged.id) continue;
      const targetCenterX = target.x + target.width / 2;
      const targetCenterY = target.y + target.height / 2;
      const horizontalOffset = Math.abs(draggedCenterX - targetCenterX);

      // On top of the target.
      const gapAbove = Math.abs(dragged.y + dragged.height - target.y);
      if (gapAbove < threshold && horizontalOffset < threshold) {
        consider(gapAbove + horizontalOffset, { target, x: targetCenterX - dragged.width / 2, y: target.y - dragged.height });
      }

      // Underneath the target (new: used to be ignored).
      const gapBelow = Math.abs(dragged.y - (target.y + target.height));
      if (gapBelow < threshold && horizontalOffset < threshold) {
        consider(gapBelow + horizontalOffset + 4, { target, x: targetCenterX - dragged.width / 2, y: target.y + target.height });
      }

      // Overlapping heavily also counts as a join (little fingers are not precise).
      const overlapX = Math.min(dragged.x + dragged.width, target.x + target.width) - Math.max(dragged.x, target.x);
      const overlapY = Math.min(dragged.y + dragged.height, target.y + target.height) - Math.max(dragged.y, target.y);
      if (overlapX > Math.min(dragged.width, target.width) * 0.6 && overlapY > Math.min(dragged.height, target.height) * 0.6) {
        consider(threshold * 0.9, { target, x: dragged.x, y: dragged.y });
      }

      if (state.mode === "rush") {
        const verticalOffset = Math.abs(draggedCenterY - targetCenterY);
        const leftGap = Math.abs(dragged.x - (target.x + target.width));
        const rightGap = Math.abs(dragged.x + dragged.width - target.x);
        if (verticalOffset < threshold && leftGap < threshold) {
          consider(verticalOffset + leftGap, { target, x: target.x + target.width, y: targetCenterY - dragged.height / 2 });
        }
        if (verticalOffset < threshold && rightGap < threshold) {
          consider(verticalOffset + rightGap, { target, x: target.x - dragged.width, y: targetCenterY - dragged.height / 2 });
        }
      }
    }
    return best;
  }

  function combineLimit() {
    return state.mode === "rush" ? rushConfig().combineMax : 10;
  }

  function settleDrop(block, current) {
    const snap = findSnap(block);
    if (!snap) {
      if (current.moved) NB.sfx.drop();
      checkWinCondition();
      return;
    }

    if (block.value + snap.target.value > combineLimit()) {
      rejectAndReturn(block, current);
      return;
    }

    const element = elements.get(block.id);
    element?.classList.add("is-snapping", "is-settling");
    setBlockPosition(block, snap.x, snap.y, false);
    window.setTimeout(() => {
      element?.classList.remove("is-snapping", "is-settling");
      const joined = combineBlocks(block, snap.target);
      if (joined) celebrateJoin(joined);
      checkWinCondition();
    }, 100);
  }

  function rejectAndReturn(block, current) {
    const element = elements.get(block.id);
    if (!element) return;
    NB.sfx.boing();
    const center = NB.centerOf(element);
    NB.floatText(center.x, center.y - 20, state.mode === "rush" ? "Too big!" : "Max 10!", "warn");
    element.classList.add("is-rejected", "is-settling", "is-returning");
    window.setTimeout(() => element.classList.remove("is-rejected"), 260);
    window.setTimeout(() => element.classList.remove("is-settling", "is-returning"), 240);

    if (current.fromTray) {
      // It came from the tray, so send it home there.
      window.setTimeout(() => putAway(block), 240);
      return;
    }
    setBlockPosition(block, current.startX, current.startY);
  }

  function combineBlocks(first, second) {
    const a = getBlock(first.id);
    const b = getBlock(second.id);
    if (!a || !b) return null;
    const combinedValue = a.value + b.value;
    if (combinedValue > combineLimit()) return null;

    const metrics = metricsFor(combinedValue);
    let nextX;
    let nextY;
    if (state.mode === "rush") {
      const minX = Math.min(a.x, b.x);
      const minY = Math.min(a.y, b.y);
      const maxX = Math.max(a.x + a.width, b.x + b.width);
      const maxY = Math.max(a.y + a.height, b.y + b.height);
      nextX = (minX + maxX) / 2 - metrics.width / 2;
      nextY = (minY + maxY) / 2 - metrics.height / 2;
    } else {
      const bottomEdge = Math.max(a.y + a.height, b.y + b.height);
      nextX = b.x + b.width / 2 - metrics.width / 2;
      nextY = bottomEdge - metrics.height;
    }

    removeBlock(a.id);
    removeBlock(b.id);
    return spawnBlock(combinedValue, nextX, nextY, { celebrate: true });
  }

  function celebrateJoin(block) {
    const element = elements.get(block.id);
    NB.sfx.combine(block.value);
    if (element) {
      const center = NB.centerOf(element);
      NB.sparkle(center.x, center.y, 10);
    }
    if (state.mode === "build") {
      NB.speak(block.value);
      recordBuilt(block.value, element);
    } else if (block.value !== state.target) {
      NB.speak(block.value);
    }
  }

  /* ------------------------------------------------------------------ Build Lab */

  function recordBuilt(value, element) {
    if (value < 2 || value > 10 || NB.progress.built.includes(value)) return;
    NB.progress.built.push(value);
    NB.progress.built.sort((a, b) => a - b);
    NB.awardBonus("build");
    renderCollection(value);
    if (element) {
      const center = NB.centerOf(element);
      NB.confetti(center.x, center.y, { count: 26, power: 0.8 });
    }
    NB.sfx.fanfare();
    NB.toast(`<b>New number!</b> You made <b class="toast-num" style="--c:${NB.colorFor(value)}">${value}</b> ⭐`);
    if (NB.progress.built.length === 9) {
      later(() => NB.toast("<b>Wow!</b> You built every number from 2 to 10! 🏆", 3200), 2400);
    }
  }

  function renderCollection(justAdded) {
    buildCollection.innerHTML = "";
    const label = NB.el("span", "collection-label", "Made:");
    buildCollection.appendChild(label);
    for (let value = 2; value <= 10; value += 1) {
      const done = NB.progress.built.includes(value);
      const chip = NB.el("span", `collection-chip${done ? " is-done" : ""}${value === justAdded ? " is-new" : ""}`, value);
      chip.style.setProperty("--c", NB.colorFor(value));
      buildCollection.appendChild(chip);
    }
  }

  /* ------------------------------------------------------------------ Number Rush */

  function renderRushProgress() {
    rushProgress.innerHTML = "";
    for (let index = 0; index < RUSH_ROUND; index += 1) {
      const result = state.results[index];
      const dot = NB.el("span", `rush-dot${result === true ? " is-made" : result === false ? " is-missed" : ""}${index === state.targetIndex - 1 && result === undefined ? " is-current" : ""}`);
      dot.textContent = result === true ? "★" : "";
      rushProgress.appendChild(dot);
    }
  }

  function generateTarget() {
    const config = rushConfig();
    let target = config.minTarget;
    let attempts = 0;
    do {
      target = NB.randomInt(config.minTarget, config.maxTarget);
      attempts += 1;
      // Avoid targets you can just pick from the tray, and avoid repeats.
    } while ((state.history.includes(target) || (state.level >= 2 && config.trayValues.includes(target))) && attempts < 20);
    state.history.push(target);
    if (state.history.length > 6) state.history.shift();
    return target;
  }

  function nextTarget() {
    if (!state.running || state.mode !== "rush") return;
    if (state.targetIndex >= RUSH_ROUND) {
      finishRush();
      return;
    }
    cancelTimer();
    clearBlocks();
    state.targetIndex += 1;
    state.target = generateTarget();
    state.timeLimit = rushConfig().duration;
    state.remaining = state.timeLimit;
    state.lastTickSecond = null;
    state.challengeActive = true;
    targetBubble.innerHTML = `Make <b class="target-num">${state.target}</b>!`;
    targetBubble.classList.remove("is-won", "is-missed");
    targetBubble.classList.remove("is-new");
    void targetBubble.offsetWidth;
    targetBubble.classList.add("is-new");
    timerFill.style.width = "100%";
    timerFill.classList.remove("is-low");
    renderTray();
    renderRushProgress();
    NB.speak(`Make ${state.target}!`);
    state.lastFrame = performance.now();
    state.timerFrame = requestAnimationFrame(updateTimer);
  }

  function cancelTimer() {
    if (state.timerFrame) {
      cancelAnimationFrame(state.timerFrame);
      state.timerFrame = 0;
    }
  }

  function updateTimer(now) {
    if (!state.running || state.mode !== "rush" || !state.challengeActive) return;
    // Cap each step so time does not drain while the app is hidden or the phone is locked.
    const delta = Math.min(0.1, Math.max(0, (now - state.lastFrame) / 1000));
    state.lastFrame = now;
    state.remaining = Math.max(0, state.remaining - delta);
    const ratio = NB.clamp(state.remaining / state.timeLimit, 0, 1);
    timerFill.style.width = `${ratio * 100}%`;
    timerFill.classList.toggle("is-low", state.remaining <= 10);

    const second = Math.ceil(state.remaining);
    if (second <= 5 && second > 0 && second !== state.lastTickSecond) {
      state.lastTickSecond = second;
      NB.sfx.tick();
    }

    if (state.remaining <= 0) {
      handleTimerExpired();
      return;
    }
    state.timerFrame = requestAnimationFrame(updateTimer);
  }

  function handleTimerExpired() {
    state.challengeActive = false;
    cancelTimer();
    state.results[state.targetIndex - 1] = false;
    renderRushProgress();
    renderTray();
    targetBubble.innerHTML = `Time's up! It was <b class="target-num">${state.target}</b>`;
    targetBubble.classList.add("is-missed");
    NB.sfx.wrong();
    NB.speak("Time's up! Let's try another one.");
    later(nextTarget, 1900);
  }

  function checkWinCondition() {
    if (state.mode !== "rush" || !state.challengeActive || state.target === null) return;
    const winner = blocks.find((block) => block.value === state.target);
    if (!winner) return;

    state.challengeActive = false;
    cancelTimer();
    state.results[state.targetIndex - 1] = true;
    renderRushProgress();
    renderTray();
    targetBubble.innerHTML = `${NB.pick(NB.PRAISE)} <b class="target-num">${state.target}</b>!`;
    targetBubble.classList.add("is-won");
    const element = elements.get(winner.id);
    NB.cheer(element);
    if (element) {
      const center = NB.centerOf(element);
      NB.confetti(center.x, center.y);
    }
    NB.sfx.correct();
    NB.speak(`${NB.pick(NB.PRAISE)} You made ${state.target}!`);
    later(nextTarget, 1800);
  }

  function finishRush() {
    cancelTimer();
    state.challengeActive = false;
    const made = state.results.filter(Boolean).length;
    const stars = made >= RUSH_ROUND ? 3 : made >= 3 ? 2 : made >= 1 ? 1 : 0;
    NB.finishGame({
      id: "rush",
      level: state.level,
      stars,
      detail: `You built ${made} of ${RUSH_ROUND} numbers on ${rushConfig().label}.`,
    });
  }

  /* ------------------------------------------------------------------ enter / exit */

  function enter(mode, level) {
    state.running = true;
    state.mode = mode;
    state.level = level || 1;
    state.target = null;
    state.challengeActive = false;
    state.results = [];
    state.history = [];
    state.targetIndex = 0;
    clearLater();
    cancelTimer();
    clearBlocks();
    NB.showScreen("stack");

    screen.classList.toggle("is-rush", mode === "rush");
    challengeHud.hidden = mode !== "rush";
    buildCollection.hidden = mode !== "build";
    state.trayValues = mode === "rush" ? [...rushConfig().trayValues] : [...BUILD_TRAY];

    configureUnit();
    renderTray();

    if (mode === "build") {
      renderCollection();
      NB.speak("Drag the blocks and stack them up!");
    } else {
      nextTarget();
    }
  }

  function exit() {
    state.running = false;
    state.challengeActive = false;
    drag = null;
    clearLater();
    cancelTimer();
    clearBlocks();
    screen.classList.remove("is-dragging-block");
  }

  function reset() {
    if (!state.running) return;
    if (state.mode === "rush") {
      // Clear the blocks but keep the same target and timer.
      clearBlocks();
      NB.sfx.poof();
      return;
    }
    clearBlocks();
    NB.sfx.poof();
  }

  function syncLayout() {
    resizeFrame = 0;
    if (!state.running) return;
    configureUnit();
    renderTray();
    for (const block of blocks) {
      const metrics = metricsFor(block.value);
      block.width = metrics.width;
      block.height = metrics.height;
      const element = elements.get(block.id);
      if (element) NB.renderBlock(element, block.value, { unit, compactTen: compactTen(), badge: true });
      setBlockPosition(block, block.x, block.y);
    }
  }

  function queueLayout() {
    if (!resizeFrame) resizeFrame = requestAnimationFrame(syncLayout);
  }

  trayLane.addEventListener("pointerdown", handleTrayPointerDown, { passive: false });
  sandbox.addEventListener("pointerdown", handleSandboxPointerDown, { passive: false });
  window.addEventListener("pointermove", handlePointerMove, { passive: false });
  window.addEventListener("pointerup", handlePointerUp, { passive: false });
  window.addEventListener("pointercancel", handlePointerUp, { passive: false });
  window.addEventListener("resize", queueLayout);
  window.addEventListener("orientationchange", queueLayout);

  NB.registerGame("build", { start: () => enter("build", 1), stop: exit, reset });
  NB.registerGame("rush", { start: (level) => enter("rush", level), stop: exit, reset });

  // Handy for debugging in the console.
  NB.stack = { blocks, state, combineBlocks, spawnBlock: (value, x, y) => spawnBlock(value, x, y) };
})();
