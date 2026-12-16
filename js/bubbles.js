/*
 * Bubble Pop: number bubbles float up; pop the ones that match the target.
 * 45 seconds, the target changes every 5 pops. Wrong taps just wobble.
 */
(() => {
  "use strict";

  const NB = window.NB;
  const ROUND_SECONDS = 45;
  const POPS_PER_TARGET = 5;
  const LEVELS = {
    1: { min: 1, max: 5, spawnEvery: 0.95, speed: [55, 95], targetShare: 0.45 },
    2: { min: 1, max: 10, spawnEvery: 0.8, speed: [70, 120], targetShare: 0.4 },
    3: { min: 1, max: 20, spawnEvery: 0.65, speed: [85, 145], targetShare: 0.35 },
  };

  const screen = document.querySelector("#bubbleScreen");
  const field = document.querySelector("#bubbleField");
  const targetEl = document.querySelector("#bubbleTarget");
  const scoreEl = document.querySelector("#bubbleScore");
  const timerEl = document.querySelector("#bubbleTimer");

  const game = {
    active: false,
    level: 1,
    target: 1,
    score: 0,
    popsThisTarget: 0,
    remaining: ROUND_SECONDS,
    spawnClock: 0,
    lastFrame: 0,
    frame: 0,
    bubbles: [],
    nextId: 1,
    lastTick: null,
  };

  function config() {
    return LEVELS[game.level] || LEVELS[1];
  }

  function bubbleSize() {
    const width = field.clientWidth || 360;
    return NB.clamp(Math.round(width / 4.8), 74, 120);
  }

  function setTarget(initial = false) {
    const { min, max } = config();
    let next = game.target;
    while (next === game.target) next = NB.randomInt(min, max);
    game.target = next;
    game.popsThisTarget = 0;
    targetEl.innerHTML = `Pop the <b class="target-num" style="--c:${NB.colorFor(next)}">${next}</b>s!`;
    targetEl.classList.remove("is-new");
    void targetEl.offsetWidth;
    targetEl.classList.add("is-new");
    NB.speak(initial ? `Pop all the ${next}s!` : `Now pop the ${next}s!`);
    // Make sure some of the new target are on screen soon.
    game.spawnClock = config().spawnEvery;
  }

  function spawnBubble(forceTarget = false) {
    const { min, max, speed, targetShare } = config();
    const size = bubbleSize();
    const width = field.clientWidth;
    const height = field.clientHeight;
    const hasTargetOnScreen = game.bubbles.some((b) => b.value === game.target && !b.popping && b.y > size);
    const isTarget = forceTarget || !hasTargetOnScreen || Math.random() < targetShare;
    let value = game.target;
    if (!isTarget) {
      while (value === game.target) value = NB.randomInt(min, max);
    }

    // Find an x that does not overlap bubbles near the bottom.
    let x = 0;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      x = NB.randomInt(4, Math.max(4, width - size - 4));
      const clash = game.bubbles.some((b) => Math.abs(b.x - x) < size * 0.9 && b.y > height - size * 1.6);
      if (!clash) break;
    }

    const element = NB.el("button", "bubble");
    element.type = "button";
    element.style.width = `${size}px`;
    element.style.height = `${size}px`;
    element.style.setProperty("--c", NB.colorFor(value));
    element.style.fontSize = `${Math.round(size * (value >= 10 ? 0.46 : 0.56))}px`;
    element.setAttribute("aria-label", `Bubble ${value}`);
    const label = NB.el("span", "bubble-num", value);
    element.appendChild(label);
    const id = game.nextId;
    game.nextId += 1;
    element.dataset.id = String(id);
    field.appendChild(element);

    const bubble = {
      id,
      value,
      element,
      x,
      y: height + 4,
      size,
      speed: NB.randomInt(speed[0], speed[1]) * NB.clamp(height / 600, 0.75, 1.4),
      wobble: Math.random() * Math.PI * 2,
      popping: false,
    };
    game.bubbles.push(bubble);
    place(bubble);
  }

  function place(bubble) {
    const sway = Math.sin(bubble.wobble) * 8;
    bubble.element.style.transform = `translate3d(${bubble.x + sway}px, ${bubble.y}px, 0)`;
  }

  function removeBubble(bubble) {
    bubble.element.remove();
    game.bubbles = game.bubbles.filter((b) => b !== bubble);
  }

  function tick(now) {
    if (!game.active) return;
    // Cap the step so hiding the app pauses the round instead of skipping it.
    const delta = Math.min(0.1, Math.max(0, (now - game.lastFrame) / 1000));
    game.lastFrame = now;

    game.remaining = Math.max(0, game.remaining - delta);
    timerEl.style.width = `${(game.remaining / ROUND_SECONDS) * 100}%`;
    timerEl.classList.toggle("is-low", game.remaining <= 10);
    const second = Math.ceil(game.remaining);
    if (second <= 5 && second > 0 && second !== game.lastTick) {
      game.lastTick = second;
      NB.sfx.tick();
    }

    game.spawnClock += delta;
    const maxOnScreen = Math.max(5, Math.floor(field.clientWidth / bubbleSize()) + 3);
    if (game.spawnClock >= config().spawnEvery && game.bubbles.length < maxOnScreen) {
      game.spawnClock = 0;
      spawnBubble();
    }

    for (const bubble of [...game.bubbles]) {
      if (bubble.popping) continue;
      bubble.y -= bubble.speed * delta;
      bubble.wobble += delta * 2.2;
      place(bubble);
      if (bubble.y < -bubble.size - 10) removeBubble(bubble);
    }

    if (game.remaining <= 0) {
      finish();
      return;
    }
    game.frame = requestAnimationFrame(tick);
  }

  function handlePop(event) {
    const element = event.target.closest(".bubble");
    if (!element || !game.active) return;
    event.preventDefault();
    NB.audio();
    const bubble = game.bubbles.find((b) => b.id === Number(element.dataset.id));
    if (!bubble || bubble.popping) return;
    const center = NB.centerOf(element);

    if (bubble.value === game.target) {
      bubble.popping = true;
      element.classList.add("is-popping");
      NB.sfx.pop();
      NB.sparkle(center.x, center.y, 8);
      game.score += 1;
      game.popsThisTarget += 1;
      scoreEl.textContent = String(game.score);
      scoreEl.classList.remove("is-bump");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("is-bump");
      NB.floatText(center.x, center.y - 10, "+1", "good");
      window.setTimeout(() => removeBubble(bubble), 260);
      if (game.popsThisTarget >= POPS_PER_TARGET) {
        NB.sfx.correct();
        window.setTimeout(() => game.active && setTarget(), 300);
      }
    } else {
      element.classList.remove("is-wrong");
      void element.offsetWidth;
      element.classList.add("is-wrong");
      NB.sfx.wrong();
      NB.speak(`That's ${bubble.value}`, { rate: 1.05 });
    }
  }

  function finish() {
    game.active = false;
    cancelAnimationFrame(game.frame);
    const goal = { 1: 18, 2: 18, 3: 20 }[game.level];
    const stars = game.score >= goal ? 3 : game.score >= Math.round(goal * 0.55) ? 2 : game.score >= 1 ? 1 : 0;
    NB.finishGame({
      id: "bubbles",
      level: game.level,
      stars,
      detail: `You popped ${game.score} bubble${game.score === 1 ? "" : "s"}!`,
    });
  }

  function start(level) {
    stop();
    game.level = level || 1;
    game.score = 0;
    game.remaining = ROUND_SECONDS;
    game.spawnClock = 0;
    game.lastTick = null;
    game.target = null;
    scoreEl.textContent = "0";
    timerEl.style.width = "100%";
    timerEl.classList.remove("is-low");
    NB.showScreen("bubbles");
    game.active = true;
    requestAnimationFrame(() => {
      if (!game.active) return;
      setTarget(true);
      spawnBubble(true);
      game.lastFrame = performance.now();
      game.frame = requestAnimationFrame(tick);
    });
  }

  function stop() {
    game.active = false;
    cancelAnimationFrame(game.frame);
    game.bubbles.forEach((b) => b.element.remove());
    game.bubbles = [];
  }

  field.addEventListener("pointerdown", handlePop, { passive: false });
  screen.addEventListener("contextmenu", (event) => event.preventDefault());

  NB.registerGame("bubbles", { start, stop });
})();
