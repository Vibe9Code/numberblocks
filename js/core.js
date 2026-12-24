/*
 * Shared engine for every game: block drawing, sound, voice, storage and effects.
 * Everything hangs off window.NB so the game files can share it without a build step.
 */
(() => {
  "use strict";

  const NB = (window.NB = window.NB || {});
  const SVG_NS = "http://www.w3.org/2000/svg";
  NB.SVG_NS = SVG_NS;

  /* ------------------------------------------------------------------ colours */

  NB.BLOCK_COLORS = {
    1: "#FF1A1A",
    2: "#FF8000",
    3: "#FFE600",
    4: "#00CC00",
    5: "#3399FF",
    6: "#8A3FFC",
    7: "#FF4FB8",
    8: "#C24CFF",
    9: "#A8A8A8",
    10: "#FFFFFF",
  };

  NB.RAINBOW_SEVEN = ["#FF1A1A", "#FF8000", "#FFE600", "#00CC00", "#3399FF", "#4E57FF", "#A04CFF"];

  NB.TENS_REFERENCE_COLORS = {
    10: { fillStart: "#FFFFFF", fillMid: "#FFFFFF", fillEnd: "#FFF3F3", stroke: "#E2363C", grid: "#E2363C", shine: "rgba(255, 255, 255, 0.82)", digit: "#E2363C" },
    20: { fillStart: "#FFF0C8", fillMid: "#F4D596", fillEnd: "#E7BC78", stroke: "#C57C35", grid: "rgba(159, 99, 35, 0.52)", shine: "rgba(255, 246, 218, 0.72)", digit: "#704318" },
    30: { fillStart: "#F7F3A6", fillMid: "#E6E06D", fillEnd: "#D1CB55", stroke: "#A09A36", grid: "rgba(129, 125, 38, 0.5)", shine: "rgba(255, 255, 202, 0.76)", digit: "#5F5A1C" },
    40: { fillStart: "#D9F7CE", fillMid: "#B7E9AF", fillEnd: "#8BD583", stroke: "#35B74A", grid: "rgba(38, 151, 58, 0.48)", shine: "rgba(230, 255, 222, 0.76)", digit: "#176A2B" },
    50: { fillStart: "#C4F1F6", fillMid: "#91D9E3", fillEnd: "#70C4D0", stroke: "#2B7581", grid: "rgba(35, 103, 114, 0.5)", shine: "rgba(220, 255, 255, 0.74)", digit: "#144A56" },
    60: { fillStart: "#B6A8F3", fillMid: "#967FE6", fillEnd: "#8064D7", stroke: "#5631B7", grid: "rgba(75, 42, 166, 0.52)", shine: "rgba(218, 210, 255, 0.66)", digit: "#2E1A78" },
    70: {
      gradientX2: "100%",
      gradientY2: "0%",
      gradientStops: [
        { offset: "0%", color: "#F15358" },
        { offset: "16%", color: "#F39A42" },
        { offset: "32%", color: "#F2E65F" },
        { offset: "49%", color: "#79DC77" },
        { offset: "66%", color: "#64D6E5" },
        { offset: "83%", color: "#6E85E8" },
        { offset: "100%", color: "#A06BE8" },
      ],
      stroke: "#7E53AA",
      grid: "rgba(82, 55, 129, 0.42)",
      shine: "rgba(255, 255, 255, 0.54)",
      digit: "#4A2E79",
    },
    80: { fillStart: "#F1B7F1", fillMid: "#D987DD", fillEnd: "#C06ACB", stroke: "#7D3F86", grid: "rgba(98, 43, 105, 0.52)", shine: "rgba(255, 222, 255, 0.62)", digit: "#682D73" },
    90: { fillStart: "#BFCBD0", fillMid: "#8E9EA5", fillEnd: "#63737A", stroke: "#3F4B51", grid: "rgba(45, 56, 61, 0.5)", shine: "rgba(236, 246, 250, 0.58)", digit: "#263238" },
    100: { fillStart: "#E9A0A8", fillMid: "#D36B76", fillEnd: "#B85865", stroke: "#75323D", grid: "rgba(105, 43, 53, 0.5)", shine: "rgba(255, 212, 216, 0.58)", digit: "#5E2530" },
  };

  /* Numbers that are not a round ten borrow the colours of their tens family, so 47 looks like 40. */
  NB.DEFAULT_COMPOSITE_COLORS = {
    fillStart: "#FFFFFF",
    fillMid: "#DCE5EF",
    fillEnd: "#F8FBFF",
    stroke: "rgba(22, 42, 66, 0.35)",
    grid: "rgba(74, 99, 132, 0.16)",
    shine: "rgba(255, 255, 255, 0.82)",
    digit: "#132136",
  };

  NB.colorFor = (value) => {
    if (value >= 1 && value <= 10) {
      return value === 10 ? "#E2363C" : NB.BLOCK_COLORS[value];
    }
    const family = getCompositeColors(value);
    return family.stroke && !family.stroke.startsWith("rgba") ? family.stroke : "#5B7FB5";
  };

  /* ------------------------------------------------------------------ game registry */

  NB.gameHandlers = {};
  NB.registerGame = (id, handlers) => {
    NB.gameHandlers[id] = handlers;
  };

  /* ------------------------------------------------------------------ helpers */

  NB.clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  NB.randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  NB.pick = (list) => list[Math.floor(Math.random() * list.length)];
  NB.shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  NB.el = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  };

  /** Pick `count` answer choices around `answer`, always including it. */
  NB.makeChoices = (answer, count, { min = 0, max = 100, spread = 3, step = 1 } = {}) => {
    const choices = new Set([answer]);
    let guard = 0;
    while (choices.size < count && guard < 200) {
      guard += 1;
      const offset = NB.randomInt(1, spread) * step * (Math.random() < 0.5 ? -1 : 1);
      const candidate = answer + offset;
      if (candidate >= min && candidate <= max) choices.add(candidate);
      if (guard > 60) spread += 1;
    }
    return NB.shuffle([...choices]);
  };

  /* ------------------------------------------------------------------ storage */

  const PROGRESS_KEY = "numberblocks-progress-v2";

  function defaultProgress() {
    return { stars: 0, sound: true, built: [], games: {} };
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...defaultProgress(),
          ...parsed,
          built: Array.isArray(parsed.built) ? parsed.built : [],
          games: parsed.games && typeof parsed.games === "object" ? parsed.games : {},
        };
      }
    } catch {
      // Storage can be blocked (private mode) or corrupt: start fresh.
    }
    return defaultProgress();
  }

  NB.progress = loadProgress();

  NB.saveProgress = () => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(NB.progress));
    } catch {
      // The game still works for this visit without storage.
    }
  };

  NB.gameRecord = (id) => {
    if (!NB.progress.games[id]) {
      NB.progress.games[id] = { unlocked: 1, plays: 0, levelStars: {} };
    }
    const record = NB.progress.games[id];
    record.levelStars = record.levelStars || {};
    record.unlocked = record.unlocked || 1;
    return record;
  };

  /** Show the saved star total (stars themselves are given by NB.award in rewards.js). */
  NB.showStars = () => {
    const counter = document.querySelector("#starCount");
    if (counter) {
      counter.textContent = String(NB.progress.stars);
      const wrap = counter.parentElement;
      wrap.classList.remove("is-bumping");
      void wrap.offsetWidth;
      wrap.classList.add("is-bumping");
    }
  };

  /* ------------------------------------------------------------------ sound */

  let audioContext = null;

  NB.audio = () => {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      try {
        audioContext = new AudioContextClass();
      } catch {
        return null;
      }
    }
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => {});
    }
    return audioContext;
  };

  function tone(frequency, { at = 0, duration = 0.18, type = "sine", gain = 0.12, slideTo = null } = {}) {
    if (!NB.progress.sound) return;
    const context = NB.audio();
    if (!context) return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) {
      oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    }
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  const SCALE = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99];

  NB.sfx = {
    tap() {
      tone(720, { duration: 0.07, type: "triangle", gain: 0.08 });
    },
    pick() {
      tone(420, { duration: 0.09, type: "triangle", gain: 0.07, slideTo: 620 });
    },
    drop() {
      tone(300, { duration: 0.08, type: "triangle", gain: 0.06, slideTo: 220 });
    },
    note(value) {
      const index = Math.max(0, (value - 1) % SCALE.length);
      tone(SCALE[index], { duration: 0.22, type: "triangle", gain: 0.1 });
    },
    combine(value) {
      const base = SCALE[Math.max(0, (value - 1) % SCALE.length)];
      tone(base, { duration: 0.12, type: "triangle", gain: 0.1 });
      tone(base * 1.26, { at: 0.07, duration: 0.12, type: "triangle", gain: 0.1 });
      tone(base * 1.5, { at: 0.14, duration: 0.22, type: "triangle", gain: 0.1 });
    },
    pop() {
      tone(480, { duration: 0.1, type: "sine", gain: 0.14, slideTo: 1100 });
    },
    correct() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        tone(frequency, { at: index * 0.07, duration: 0.2, type: "triangle", gain: 0.1 });
      });
    },
    wrong() {
      tone(240, { duration: 0.22, type: "sine", gain: 0.1, slideTo: 150 });
    },
    boing() {
      tone(180, { duration: 0.18, type: "triangle", gain: 0.1, slideTo: 340 });
      tone(340, { at: 0.12, duration: 0.16, type: "triangle", gain: 0.08, slideTo: 170 });
    },
    poof() {
      tone(900, { duration: 0.16, type: "sine", gain: 0.06, slideTo: 200 });
    },
    tick() {
      tone(1200, { duration: 0.04, type: "square", gain: 0.03 });
    },
    star(index = 0) {
      tone(880 * Math.pow(1.19, index), { duration: 0.28, type: "triangle", gain: 0.1 });
      tone(1320 * Math.pow(1.19, index), { at: 0.05, duration: 0.24, type: "sine", gain: 0.05 });
    },
    fanfare() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        tone(frequency, { at: index * 0.1, duration: index === 4 ? 0.5 : 0.16, type: "triangle", gain: 0.1 });
      });
    },
    choo() {
      tone(587, { duration: 0.35, type: "sawtooth", gain: 0.035 });
      tone(740, { duration: 0.35, type: "sawtooth", gain: 0.03 });
      tone(587, { at: 0.42, duration: 0.5, type: "sawtooth", gain: 0.035 });
      tone(740, { at: 0.42, duration: 0.5, type: "sawtooth", gain: 0.03 });
    },
  };

  /* ------------------------------------------------------------------ voice */

  let chosenVoice = null;

  function chooseVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    const english = voices.filter((voice) => /^en[-_]/i.test(voice.lang));
    const preferred = ["Samantha", "Google US English", "Karen", "Moira", "Tessa", "Serena", "Google UK English Female"];
    for (const name of preferred) {
      const match = english.find((voice) => voice.name.includes(name));
      if (match) return match;
    }
    return english[0] || null;
  }

  if ("speechSynthesis" in window) {
    chosenVoice = chooseVoice();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
      chosenVoice = chooseVoice();
    });
  }

  NB.speak = (text, { rate = 0.95, pitch = 1.15, interrupt = true } = {}) => {
    if (!NB.progress.sound || !("speechSynthesis" in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (interrupt) synth.cancel();
      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.lang = chosenVoice?.lang || "en-US";
      if (chosenVoice) utterance.voice = chosenVoice;
      synth.speak(utterance);
    } catch {
      // Speech is a bonus; ignore failures.
    }
  };

  NB.stopSpeaking = () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  };

  NB.PRAISE = ["Yes!", "Great!", "Super!", "Brilliant!", "Well done!", "Awesome!", "Fantastic!", "You got it!"];

  /* ------------------------------------------------------------------ effects */

  const CONFETTI_COLORS = ["#FF1A1A", "#FF8000", "#FFE600", "#00CC00", "#3399FF", "#8A3FFC", "#FF4FB8"];

  NB.confetti = (x, y, { count = 34, power = 1 } = {}) => {
    const layer = document.querySelector("#confettiLayer");
    if (!layer) return;
    for (let index = 0; index < count; index += 1) {
      const piece = document.createElement("div");
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.3;
      const distance = NB.randomInt(80, 220) * power;
      piece.className = `confetti-piece${index % 3 === 0 ? " round" : ""}`;
      piece.style.left = `${x}px`;
      piece.style.top = `${y}px`;
      piece.style.background = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
      piece.style.setProperty("--tx", `${Math.cos(angle) * distance}px`);
      piece.style.setProperty("--ty", `${Math.sin(angle) * distance + NB.randomInt(120, 230) * power}px`);
      piece.style.setProperty("--spin", `${NB.randomInt(220, 760)}deg`);
      layer.appendChild(piece);
      window.setTimeout(() => piece.remove(), 1000);
    }
  };

  NB.sparkle = (x, y, count = 10) => {
    const layer = document.querySelector("#confettiLayer");
    if (!layer) return;
    for (let index = 0; index < count; index += 1) {
      const star = document.createElement("div");
      const angle = (Math.PI * 2 * index) / count;
      const distance = NB.randomInt(34, 70);
      star.className = "sparkle";
      star.textContent = "✦";
      star.style.left = `${x}px`;
      star.style.top = `${y}px`;
      star.style.color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
      star.style.setProperty("--tx", `${Math.cos(angle) * distance}px`);
      star.style.setProperty("--ty", `${Math.sin(angle) * distance}px`);
      layer.appendChild(star);
      window.setTimeout(() => star.remove(), 700);
    }
  };

  NB.centerOf = (element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };

  NB.floatText = (x, y, text, className = "") => {
    const layer = document.querySelector("#confettiLayer");
    if (!layer) return;
    const label = NB.el("div", `float-text ${className}`.trim(), text);
    label.style.left = `${x}px`;
    label.style.top = `${y}px`;
    layer.appendChild(label);
    window.setTimeout(() => label.remove(), 1100);
  };

  NB.toast = (html, duration = 2200) => {
    const layer = document.querySelector("#toastLayer");
    if (!layer) return;
    const toast = NB.el("div", "toast");
    toast.innerHTML = html;
    layer.appendChild(toast);
    window.setTimeout(() => toast.classList.add("is-leaving"), duration);
    window.setTimeout(() => toast.remove(), duration + 400);
  };

  /* ------------------------------------------------------------------ block drawing */

  let nextPaintId = 1;

  function getCompositeColors(value) {
    if (NB.TENS_REFERENCE_COLORS[value]) return NB.TENS_REFERENCE_COLORS[value];
    const family = Math.min(100, Math.floor(value / 10) * 10);
    return NB.TENS_REFERENCE_COLORS[family] || NB.DEFAULT_COMPOSITE_COLORS;
  }

  NB.getShape = (value, { compactTen = false } = {}) => {
    if (value > 10 || (value === 10 && compactTen)) {
      if (value >= 100) {
        return { columns: 3, rows: 1.9, className: "shape-hundred-flat", composite: true, viewWidth: 300, viewHeight: 190 };
      }
      return { columns: 2.35, rows: 1.3, className: "shape-ten-rod", composite: true, viewWidth: 235, viewHeight: 130 };
    }
    if (value === 4) return { columns: 2, rows: 2, className: "shape-square-2" };
    if (value === 9) return { columns: 3, rows: 3, className: "shape-square-3" };
    return { columns: 1, rows: value, className: "shape-tower" };
  };

  NB.getMetrics = (value, unit, options = {}) => {
    const shape = NB.getShape(value, options);
    return {
      ...shape,
      unit,
      width: shape.columns * unit,
      height: shape.rows * unit,
      viewWidth: shape.viewWidth ?? shape.columns * 100,
      viewHeight: shape.viewHeight ?? shape.rows * 100,
    };
  };

  /* Android "force dark" and some Samsung browsers recolour SVGs; pin every paint. */
  function lockSvgPaint(element) {
    element.style.setProperty("color-scheme", "only light", "important");
    element.style.setProperty("forced-color-adjust", "none", "important");
  }

  function setLockedPaint(element, property, value) {
    element.setAttribute(property, value);
    element.style.setProperty(property, value, "important");
    lockSvgPaint(element);
  }

  function lockExistingSvgPaint(svg) {
    lockSvgPaint(svg);
    svg.querySelectorAll("*").forEach((element) => {
      lockSvgPaint(element);
      ["fill", "stroke", "stop-color"].forEach((property) => {
        const value = element.getAttribute(property);
        if (value !== null) element.style.setProperty(property, value, "important");
      });
    });
  }

  NB.lockSvg = lockExistingSvgPaint;

  function svgNode(tag, attributes = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) {
      node.setAttribute(key, String(value));
    }
    return node;
  }

  function segmentFill(value, index) {
    if (value === 7) return NB.RAINBOW_SEVEN[index % NB.RAINBOW_SEVEN.length];
    return NB.BLOCK_COLORS[value] || "#FFFFFF";
  }

  function createTowerSvg(value, metrics) {
    const svg = svgNode("svg", {
      class: "block-body",
      viewBox: `0 0 ${metrics.viewWidth} ${metrics.viewHeight}`,
      preserveAspectRatio: "none",
      xmlns: SVG_NS,
    });
    lockSvgPaint(svg);
    const stroke = value === 10 ? "#E2363C" : "rgba(0, 0, 0, 0.3)";

    let index = 0;
    for (let row = 0; row < metrics.rows; row += 1) {
      for (let column = 0; column < metrics.columns; column += 1) {
        if (index >= value) break;
        const x = column * 100;
        const y = row * 100;
        const cell = svgNode("rect", { class: "segment-rect", x, y, width: 100, height: 100, "stroke-width": 1.5 });
        setLockedPaint(cell, "fill", segmentFill(value, index));
        setLockedPaint(cell, "stroke", stroke);
        svg.appendChild(cell);

        // Soft 3D: light strip on top, shade at the bottom.
        const shine = svgNode("rect", { x: x + 9, y: y + 8, width: 82, height: 11, rx: 5 });
        setLockedPaint(shine, "fill", "rgba(255, 255, 255, 0.42)");
        svg.appendChild(shine);
        const shade = svgNode("rect", { x: x + 1, y: y + 86, width: 98, height: 13 });
        setLockedPaint(shade, "fill", value === 10 ? "rgba(226, 54, 60, 0.08)" : "rgba(0, 0, 0, 0.1)");
        svg.appendChild(shade);
        index += 1;
      }
    }

    return svg;
  }

  function createCompositeSvg(value, metrics) {
    const colors = getCompositeColors(value);
    const id = `composite-fill-${value}-${nextPaintId}`;
    nextPaintId += 1;
    const majorLines = value >= 100 ? 5 : 4;
    const minorLines = value >= 100 ? 3 : 2;
    const svg = svgNode("svg", {
      class: "block-body composite-body",
      viewBox: `0 0 ${metrics.viewWidth} ${metrics.viewHeight}`,
      preserveAspectRatio: "none",
      xmlns: SVG_NS,
    });
    lockSvgPaint(svg);

    const defs = svgNode("defs");
    const stops = colors.gradientStops || [
      { offset: "0%", color: colors.fillStart },
      { offset: "52%", color: colors.fillMid },
      { offset: "100%", color: colors.fillEnd },
    ];
    const gradient = svgNode("linearGradient", {
      id,
      x1: "0%",
      y1: "0%",
      x2: colors.gradientX2 || "100%",
      y2: colors.gradientY2 || "100%",
    });
    stops.forEach((stop) => {
      gradient.appendChild(svgNode("stop", { offset: stop.offset, "stop-color": stop.color }));
    });
    defs.appendChild(gradient);
    svg.appendChild(defs);

    const body = svgNode("rect", { x: 3, y: 3, width: metrics.viewWidth - 6, height: metrics.viewHeight - 6, rx: 16, "stroke-width": 3 });
    setLockedPaint(body, "fill", `url(#${id})`);
    setLockedPaint(body, "stroke", colors.stroke);
    svg.appendChild(body);

    for (let column = 1; column < majorLines; column += 1) {
      const x = (metrics.viewWidth / majorLines) * column;
      const line = svgNode("line", { x1: x, x2: x, y1: 10, y2: metrics.viewHeight - 10, "stroke-width": 2 });
      setLockedPaint(line, "stroke", colors.grid);
      svg.appendChild(line);
    }
    for (let row = 1; row < minorLines; row += 1) {
      const y = (metrics.viewHeight / minorLines) * row;
      const line = svgNode("line", { x1: 10, x2: metrics.viewWidth - 10, y1: y, y2: y, "stroke-width": 2 });
      setLockedPaint(line, "stroke", colors.grid);
      svg.appendChild(line);
    }

    const shine = svgNode("path", {
      d: `M 18 24 C ${metrics.viewWidth * 0.36} 4 ${metrics.viewWidth * 0.66} 8 ${metrics.viewWidth - 18} 28`,
      "stroke-width": 8,
      "stroke-linecap": "round",
    });
    setLockedPaint(shine, "stroke", colors.shine);
    setLockedPaint(shine, "fill", "none");
    svg.appendChild(shine);

    const text = svgNode("text", {
      class: "composite-digit",
      x: metrics.viewWidth / 2,
      y: metrics.viewHeight / 2 + metrics.viewHeight * 0.14,
      "text-anchor": "middle",
      "font-size": value >= 100 ? 76 : 66,
      "stroke-width": 3,
    });
    setLockedPaint(text, "fill", colors.digit);
    setLockedPaint(text, "stroke", "rgba(255, 255, 255, 0.65)");
    text.textContent = String(value);
    svg.appendChild(text);
    lockExistingSvgPaint(svg);
    return svg;
  }

  function createFaceSvg(value) {
    const svg = svgNode("svg", { viewBox: "0 0 100 100", xmlns: SVG_NS, class: "block-face" });
    lockSvgPaint(svg);
    const wide = value === 4 || value === 9;
    const eyeLeft = wide ? 33 : 35;
    const eyeRight = wide ? 67 : 65;
    const eyeY = value === 9 ? 38 : 40;
    const mouth = value === 1
      ? `<path d="M 34 66 Q 50 78 66 66" fill="none" stroke="#111111" stroke-width="5" stroke-linecap="round" />`
      : `<path d="M 30 63 Q 50 86 70 63 Z" fill="#111111" stroke="none" />
         <path d="M 40 74 Q 50 81 60 74" fill="#FF6F8E" stroke="none" />`;
    const cheekFill = value === 1 ? "rgba(255, 255, 255, 0.35)" : "rgba(255, 105, 140, 0.4)";
    svg.innerHTML = `
      <g class="cheeks">
        <ellipse cx="${eyeLeft - 13}" cy="${eyeY + 22}" rx="7" ry="4.5" fill="${cheekFill}" />
        <ellipse cx="${eyeRight + 13}" cy="${eyeY + 22}" rx="7" ry="4.5" fill="${cheekFill}" />
      </g>
      <g class="eyes">
        <circle cx="${eyeLeft}" cy="${eyeY}" r="12" fill="#FFFFFF" stroke="#111111" stroke-width="2.5" />
        <circle class="pupil" cx="${eyeLeft + 1}" cy="${eyeY + 1}" r="5.5" fill="#111111" />
        <circle cx="${eyeLeft + 3}" cy="${eyeY - 2}" r="1.8" fill="#FFFFFF" />
        <circle cx="${eyeRight}" cy="${eyeY}" r="12" fill="#FFFFFF" stroke="#111111" stroke-width="2.5" />
        <circle class="pupil" cx="${eyeRight + 1}" cy="${eyeY + 1}" r="5.5" fill="#111111" />
        <circle cx="${eyeRight + 3}" cy="${eyeY - 2}" r="1.8" fill="#FFFFFF" />
      </g>
      <g class="eyebrows" stroke="#111111" stroke-width="4" stroke-linecap="round" fill="none">
        <path d="M 25 24 Q 35 19 45 24" />
        <path d="M 55 24 Q 65 19 75 24" />
      </g>
      <g class="mouth">${mouth}</g>
    `;
    lockExistingSvgPaint(svg);
    return svg;
  }

  function createFaceContainer(value, metrics) {
    const face = NB.el("div", "face-container");
    face.style.width = `${metrics.unit}px`;
    face.style.height = `${metrics.unit}px`;
    if (value === 4) {
      face.style.width = `${metrics.width}px`;
      face.style.height = `${metrics.height}px`;
    }
    if (value === 9) {
      face.style.width = `${metrics.width}px`;
      face.style.height = `${metrics.unit * 2}px`;
    }
    // Every block blinks on its own little rhythm.
    face.style.setProperty("--blink-delay", `${(Math.random() * 4).toFixed(2)}s`);
    face.style.setProperty("--blink-duration", `${(3.6 + Math.random() * 2.6).toFixed(2)}s`);
    face.appendChild(createFaceSvg(value));
    return face;
  }

  /**
   * Draw a block into `element`.
   * options: unit, compactTen, badge (show the number above the block)
   */
  NB.renderBlock = (element, value, options = {}) => {
    const unit = options.unit ?? 48;
    const metrics = NB.getMetrics(value, unit, options);
    element.className = element.className.replace(/\bshape-\S+/g, "").trim();
    element.classList.add(metrics.className);
    element.style.width = `${metrics.width}px`;
    element.style.height = `${metrics.height}px`;
    element.style.setProperty("--block-unit", `${unit}px`);
    element.innerHTML = "";
    element.appendChild(metrics.composite ? createCompositeSvg(value, metrics) : createTowerSvg(value, metrics));
    if (!metrics.composite) {
      element.appendChild(createFaceContainer(value, metrics));
    }
    if (options.badge && !metrics.composite) {
      const badge = NB.el("div", "num-badge", value);
      badge.style.setProperty("--badge-color", NB.colorFor(value));
      element.appendChild(badge);
    }
    return metrics;
  };

  NB.createBlock = (value, options = {}) => {
    const element = NB.el("div", "numberblock");
    element.dataset.value = String(value);
    if (options.id) element.dataset.id = options.id;
    if (options.preview) {
      element.classList.add("preview");
      element.setAttribute("aria-hidden", "true");
    }
    NB.renderBlock(element, value, options);
    return element;
  };

  /** Shape needed to draw `value` as ten-towers plus a remainder tower (place value). */
  NB.tensOnesLayout = (value) => {
    const tens = Math.floor(value / 10);
    const ones = value % 10;
    const parts = [];
    for (let i = 0; i < tens; i += 1) parts.push(10);
    if (ones) parts.push(ones);
    const columns = parts.reduce((sum, part) => sum + NB.getShape(part).columns, 0) + (parts.length - 1) * 0.35;
    const rows = Math.max(...parts.map((part) => NB.getShape(part).rows));
    return { parts, columns, rows };
  };

  /** A row of blocks standing on the same floor, e.g. 14 = ten tower + four. */
  NB.createTensOnes = (value, unit) => {
    const group = NB.el("div", "block-group");
    group.style.gap = `${unit * 0.35}px`;
    NB.tensOnesLayout(value).parts.forEach((part) => {
      group.appendChild(NB.createBlock(part, { unit, preview: true }));
    });
    return group;
  };

  /** Largest unit (≤ maxUnit) so a shape of columns×rows fits inside width×height. */
  NB.fitUnit = (columns, rows, width, height, maxUnit = 64) => {
    return Math.max(6, Math.floor(Math.min(maxUnit, width / Math.max(columns, 0.1), height / Math.max(rows, 0.1))));
  };

  /** Make a block jump and look happy (used when it is tapped or completes something). */
  NB.cheer = (element) => {
    if (!element) return;
    element.classList.remove("is-cheering");
    void element.offsetWidth;
    element.classList.add("is-cheering");
    window.setTimeout(() => element.classList.remove("is-cheering"), 650);
  };
})();
