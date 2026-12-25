/*
 * Title screen, navigation, level picker, results, theme and sound toggles.
 */
(() => {
  "use strict";

  const NB = window.NB;

  const GAMES = [
    {
      id: "build",
      title: "Build Lab",
      tagline: "Stack blocks to make new numbers",
      color: "#FFD84F",
      levels: null,
    },
    {
      id: "rush",
      title: "Number Rush",
      tagline: "Build the number before time runs out",
      color: "#7FD3FF",
      levels: [
        { label: "Easy", sub: "Make 2 to 10" },
        { label: "Normal", sub: "Make 11 to 99" },
        { label: "Hard", sub: "Make 100 to 200" },
      ],
      allUnlocked: true,
    },
    {
      id: "cubes",
      title: "Cube Pups 3D",
      tagline: "Build and count real 3D cubes",
      color: "#FFC24D",
      levels: [
        { label: "Level 1", sub: "Build with the pups" },
        { label: "Level 2", sub: "Count the cubes" },
        { label: "Level 3", sub: "Find the hiding cubes" },
        { label: "Free Build", sub: "Build anything you like!", free: true },
      ],
    },
    {
      id: "town",
      title: "Friend Town",
      tagline: "Invite 3D cube friends and count them",
      color: "#A8E59B",
      levels: [
        { label: "Level 1", sub: "Invite friends to the party" },
        { label: "Level 2", sub: "How many friends?" },
        { label: "Level 3", sub: "Friends come, go and hide" },
        { label: "My Town", sub: "Build a town with friends!", free: true, icon: "🏡" },
      ],
    },
    {
      id: "bonds",
      title: "Number Bonds",
      tagline: "Split a number into two parts",
      color: "#FF9DB8",
      levels: [
        { label: "Level 1", sub: "Numbers up to 5" },
        { label: "Level 2", sub: "Numbers 6 to 10" },
        { label: "Level 3", sub: "Make 10!" },
      ],
    },
    {
      id: "count",
      title: "Count Me!",
      tagline: "How many can you see?",
      color: "#9BE88F",
      levels: [
        { label: "Level 1", sub: "Count 1 to 5" },
        { label: "Level 2", sub: "Count up to 10" },
        { label: "Level 3", sub: "Count 11 to 20" },
      ],
    },
    {
      id: "add",
      title: "Add It Up",
      tagline: "Join two blocks together",
      color: "#FFB27A",
      levels: [
        { label: "Level 1", sub: "Up to 5" },
        { label: "Level 2", sub: "Up to 10" },
        { label: "Level 3", sub: "Up to 20" },
      ],
    },
    {
      id: "compare",
      title: "Big or Small?",
      tagline: "Tap the bigger or smaller number",
      color: "#D2B6FF",
      levels: [
        { label: "Level 1", sub: "Two blocks, 1 to 10" },
        { label: "Level 2", sub: "Three blocks, 1 to 20" },
        { label: "Level 3", sub: "Big numbers to 99" },
      ],
    },
    {
      id: "train",
      title: "Number Train",
      tagline: "Find the missing number",
      color: "#FF9FC6",
      levels: [
        { label: "Level 1", sub: "Count up to 10" },
        { label: "Level 2", sub: "Up and down to 20" },
        { label: "Level 3", sub: "Count in 2s, 5s, 10s" },
      ],
    },
    {
      id: "bubbles",
      title: "Bubble Pop",
      tagline: "Pop the right number, fast!",
      color: "#8FE6E0",
      levels: [
        { label: "Level 1", sub: "Numbers 1 to 5" },
        { label: "Level 2", sub: "Numbers 1 to 10" },
        { label: "Level 3", sub: "Numbers 1 to 20" },
      ],
    },
    {
      id: "story",
      section: "think",
      title: "Story Sums",
      tagline: "Listen to the story, then solve it",
      color: "#FFD27A",
      levels: [
        { label: "Level 1", sub: "Bring more, take away" },
        { label: "Level 2", sub: "How many more?" },
        { label: "Level 3", sub: "Groups and hiding things" },
      ],
    },
    {
      id: "pattern",
      section: "think",
      title: "Pattern Detective",
      tagline: "Find what's missing",
      color: "#B8E986",
      levels: [
        { label: "Level 1", sub: "What comes next?" },
        { label: "Level 2", sub: "Magic shape grid" },
        { label: "Level 3", sub: "Friend puzzles and turning arrows" },
      ],
    },
    {
      id: "shapes",
      section: "think",
      title: "Shape Spotter",
      tagline: "Count hidden triangles & squares",
      color: "#C9B8FF",
      allUnlocked: true,
      levels: [
        { label: "Level 1", sub: "Hidden shapes · Starter (2 to 6)" },
        { label: "Level 2", sub: "Hidden shapes · Challenge (up to 40!)" },
        { label: "Level 3", sub: "Follow the tangled lines" },
      ],
    },
    {
      id: "measure",
      section: "think",
      title: "Weigh & Measure",
      tagline: "Seesaws, lengths and where things are",
      color: "#8FD8FF",
      levels: [
        { label: "Level 1", sub: "Heavy or light?" },
        { label: "Level 2", sub: "How long is it?" },
        { label: "Level 3", sub: "Above, below, between" },
      ],
    },
  ];

  NB.GAMES = GAMES;

  const SECTIONS = {
    numbers: "🔢 Number games",
    think: "🧠 Think & Solve",
  };

  const screens = {
    home: document.querySelector("#homeScreen"),
    stack: document.querySelector("#stackScreen"),
    quiz: document.querySelector("#quizScreen"),
    bubbles: document.querySelector("#bubbleScreen"),
    cubes: document.querySelector("#cubeScreen"),
    town: document.querySelector("#townScreen"),
    park: document.querySelector("#parkScreen"),
  };
  const homeButton = document.querySelector("#homeButton");
  const resetButton = document.querySelector("#resetButton");
  const themeToggle = document.querySelector("#themeToggle");
  const soundToggle = document.querySelector("#soundToggle");
  const screenTitle = document.querySelector("#screenTitle");
  const starCount = document.querySelector("#starCount");
  const gameGrid = document.querySelector("#gameGrid");
  const logo = document.querySelector("#logo");
  const floaters = document.querySelector("#floaters");

  const levelOverlay = document.querySelector("#levelOverlay");
  const levelTitle = document.querySelector("#levelTitle");
  const levelTagline = document.querySelector("#levelTagline");
  const levelOptions = document.querySelector("#levelOptions");
  const levelArt = document.querySelector("#levelArt");
  const levelBack = document.querySelector("#levelBack");
  const levelRename = document.querySelector("#levelRename");

  const resultOverlay = document.querySelector("#resultOverlay");
  const resultStars = document.querySelector("#resultStars");
  const resultTitle = document.querySelector("#resultTitle");
  const resultDetail = document.querySelector("#resultDetail");
  const resultUnlock = document.querySelector("#resultUnlock");
  const resultNext = document.querySelector("#resultNext");
  const resultAgain = document.querySelector("#resultAgain");
  const resultHome = document.querySelector("#resultHome");
  const resultFriend = document.querySelector("#resultFriend");

  let current = { id: null, level: 1 };
  let resultTimers = [];

  /* ------------------------------------------------------------------ screens */

  NB.showScreen = (name) => {
    Object.entries(screens).forEach(([key, element]) => {
      element.classList.toggle("is-active", key === name);
    });
    document.body.dataset.screen = name;
  };

  function gameInfo(id) {
    return GAMES.find((game) => game.id === id);
  }

  /** Levels that give stars (a "free play" level is always open and has no stars). */
  function rankedLevels(info) {
    return info.levels ? info.levels.filter((level) => !level.free).length : 0;
  }

  function startGame(id, level = 1) {
    const info = gameInfo(id);
    const handlers = NB.gameHandlers[id];
    if (!info || !handlers) return;
    stopCurrent();
    hideOverlay(levelOverlay);
    hideOverlay(resultOverlay);
    NB.audio();
    current = { id, level };
    const record = NB.gameRecord(id);
    record.plays += 1;
    NB.saveProgress();

    homeButton.hidden = false;
    resetButton.hidden = !handlers.reset || (handlers.canReset ? !handlers.canReset(level) : false);
    const levelLabel = info.levels ? ` · ${info.levels[level - 1].label}` : "";
    screenTitle.textContent = `${info.title}${levelLabel}`;
    document.body.style.setProperty("--game-color", info.color);
    handlers.start(level);
  }

  NB.openPark = () => {
    stopCurrent();
    hideOverlay(levelOverlay);
    hideOverlay(resultOverlay);
    NB.audio();
    NB.sfx.tap();
    current = { id: "park", level: 1 };
    homeButton.hidden = false;
    resetButton.hidden = true;
    screenTitle.textContent = "My Park";
    NB.showStars();
    NB.gameHandlers.park.start();
  };

  function stopCurrent() {
    if (current.id) {
      NB.gameHandlers[current.id]?.stop();
    }
    resultTimers.forEach((id) => window.clearTimeout(id));
    resultTimers = [];
    NB.stopSpeaking();
  }

  function goHome() {
    stopCurrent();
    current = { id: null, level: 1 };
    hideOverlay(levelOverlay);
    hideOverlay(resultOverlay);
    homeButton.hidden = true;
    resetButton.hidden = true;
    screenTitle.textContent = "Numberblocks";
    NB.showScreen("home");
    renderHome();
  }

  function showOverlay(overlay) {
    overlay.hidden = false;
    overlay.classList.remove("is-open");
    void overlay.offsetWidth;
    overlay.classList.add("is-open");
  }

  function hideOverlay(overlay) {
    overlay.hidden = true;
    overlay.classList.remove("is-open");
  }

  /* ------------------------------------------------------------------ title screen */

  function renderLogo() {
    logo.innerHTML = "";
    const word = "Numberblocks";
    const colors = ["#FF1A1A", "#FF8000", "#FFD000", "#00B800", "#3399FF", "#8A3FFC", "#FF4FB8"];
    [...word].forEach((letter, index) => {
      const tile = NB.el("span", "logo-letter", letter);
      tile.style.setProperty("--c", colors[index % colors.length]);
      tile.style.animationDelay = `${index * 0.09}s`;
      logo.appendChild(tile);
    });
  }

  function renderFloaters() {
    floaters.innerHTML = "";
    const values = [1, 2, 3, 4, 5, 7];
    values.forEach((value, index) => {
      const holder = NB.el("div", "floater");
      holder.style.left = `${6 + index * 16 + Math.random() * 6}%`;
      holder.style.animationDelay = `${-index * 3.1}s`;
      holder.style.animationDuration = `${17 + (index % 3) * 4}s`;
      holder.appendChild(NB.createBlock(value, { unit: value === 4 ? 22 : 20, preview: true }));
      floaters.appendChild(holder);
    });
  }

  function cardArt(id) {
    const art = NB.el("div", `card-art art-${id}`);
    const add = (value, unit) => art.appendChild(NB.createBlock(value, { unit, preview: true }));
    switch (id) {
      case "build":
        add(2, 22);
        add(3, 22);
        add(5, 15);
        break;
      case "rush": {
        add(6, 16);
        const clock = NB.el("div", "art-clock");
        clock.innerHTML = `<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="15" fill="#fff" stroke="#172033" stroke-width="3"/><rect x="16" y="2" width="8" height="5" rx="2" fill="#172033"/><path d="M20 22 L20 13 M20 22 L27 25" stroke="#E2363C" stroke-width="3" stroke-linecap="round"/></svg>`;
        art.appendChild(clock);
        break;
      }
      case "count": {
        add(4, 26);
        const dots = NB.el("div", "art-count-label", "1 2 3 4");
        art.appendChild(dots);
        break;
      }
      case "add":
        add(2, 18);
        art.appendChild(NB.el("span", "art-sign", "+"));
        add(3, 18);
        art.appendChild(NB.el("span", "art-sign", "="));
        art.appendChild(NB.el("span", "art-q", "?"));
        break;
      case "compare":
        add(2, 16);
        add(6, 16);
        break;
      case "train": {
        const train = NB.el("div", "art-train");
        train.innerHTML = `<span class="mini-engine"></span><span class="mini-car" style="--c:#FF1A1A">1</span><span class="mini-car" style="--c:#FF8000">2</span><span class="mini-car missing">?</span>`;
        art.appendChild(train);
        break;
      }
      case "cubes": {
        const cubes = NB.el("div", "art-cubes");
        cubes.innerHTML = isoCubesSvg();
        art.appendChild(cubes);
        const pup = NB.el("div", "art-friend");
        pup.appendChild(NB.friendSvg("biscuit", "happy"));
        art.appendChild(pup);
        break;
      }
      case "town": {
        const row = NB.el("div", "art-town");
        ["🐰", "🐥", "🐸"].forEach((face, index) => {
          const pal = NB.el("span", "art-pal", face);
          pal.appendChild(NB.el("b", "", index + 1));
          row.appendChild(pal);
        });
        art.appendChild(row);
        break;
      }
      case "bonds": {
        const bond = NB.el("div", "art-bond");
        bond.innerHTML = `<svg viewBox="0 0 100 80" aria-hidden="true"><line x1="50" y1="22" x2="24" y2="58"/><line x1="50" y1="22" x2="76" y2="58"/></svg><span class="ab whole" style="--c:#3399FF">5</span><span class="ab a" style="--c:#FF8000">2</span><span class="ab b" style="--c:#FFE600">3</span>`;
        art.appendChild(bond);
        const pig = NB.el("div", "art-friend pig");
        pig.appendChild(NB.friendSvg("pip", "happy"));
        art.appendChild(pig);
        break;
      }
      case "story": {
        const pup = NB.el("div", "art-friend");
        pup.appendChild(NB.friendSvg("mochi", "happy"));
        art.appendChild(pup);
        art.appendChild(NB.el("div", "art-story-text", "🍰🍰 + 🍰 = ?"));
        break;
      }
      case "pattern": {
        const row = NB.el("div", "art-pattern-row");
        ["#FF4D4D", "#3D9BFF", "#FF4D4D", "#3D9BFF", ""].forEach((color) => {
          const dot = NB.el("span", color ? "ap-dot" : "ap-dot is-q", color ? null : "?");
          if (color) dot.style.setProperty("--c", color);
          row.appendChild(dot);
        });
        art.appendChild(row);
        break;
      }
      case "shapes": {
        const fig = NB.el("div", "art-shapes-fig");
        fig.innerHTML = `<svg viewBox="0 0 120 90" aria-hidden="true"><g fill="none" stroke="#172033" stroke-width="3" stroke-linejoin="round"><path d="M 34 10 L 6 78 L 62 78 Z M 20 44 L 48 44 L 34 78 Z" fill="#FFF3B0" fill-opacity="0.55"/><rect x="70" y="20" width="44" height="44" fill="#D6ECFF" fill-opacity="0.55"/><line x1="92" y1="20" x2="92" y2="64"/><line x1="70" y1="42" x2="114" y2="42"/><rect x="81" y="31" width="22" height="22" fill="#FFD6E7" fill-opacity="0.65"/></g></svg>`;
        NB.lockSvg(fig.firstElementChild);
        art.appendChild(fig);
        break;
      }
      case "measure": {
        const fig = NB.el("div", "art-seesaw");
        fig.innerHTML = `<svg viewBox="0 0 140 80" aria-hidden="true"><path d="M 70 58 L 60 78 L 80 78 Z" fill="#E2363C" stroke="#7a1b1f" stroke-width="2"/><g transform="rotate(-12 70 58)"><rect x="10" y="54" width="120" height="7" rx="3.5" fill="#F0A93B" stroke="#9a5a12" stroke-width="2"/><text x="26" y="50" text-anchor="middle" font-size="30">🍉</text><text x="114" y="50" text-anchor="middle" font-size="26">🎈</text></g></svg>`;
        NB.lockSvg(fig.firstElementChild);
        art.appendChild(fig);
        break;
      }
      case "bubbles":
        [3, 5, 2].forEach((value, index) => {
          const bubble = NB.el("span", "art-bubble", value);
          bubble.style.setProperty("--c", NB.colorFor(value));
          bubble.style.animationDelay = `${index * 0.4}s`;
          art.appendChild(bubble);
        });
        break;
      default:
        break;
    }
    return art;
  }

  /** A little isometric stack of cubes (2 × 2 base + 1 on top) for the card. */
  function isoCubesSvg() {
    const cube = (i, j, layer, color, dark, light) => {
      const x = 50 + (i - j) * 17;
      const y = 38 + (i + j) * 9 - layer * 20;
      return `<g transform="translate(${x} ${y})">
        <path d="M 0 -9 L 17 0 L 0 9 L -17 0 Z" fill="${light}"/>
        <path d="M -17 0 L 0 9 L 0 29 L -17 20 Z" fill="${color}"/>
        <path d="M 17 0 L 0 9 L 0 29 L 17 20 Z" fill="${dark}"/>
        <path d="M 0 -9 L 17 0 L 17 20 L 0 29 L -17 20 L -17 0 Z M -17 0 L 0 9 L 17 0 M 0 9 L 0 29" fill="none" stroke="#172033" stroke-width="1.6" stroke-linejoin="round"/>
      </g>`;
    };
    return `<svg viewBox="0 0 100 86" aria-hidden="true">
      ${cube(0, 0, 0, "#3399FF", "#1f6fd1", "#8cc6ff")}
      ${cube(0, 0, 1, "#FFE600", "#c9b400", "#fff27f")}
      ${cube(1, 0, 0, "#00CC00", "#009a00", "#7fe57f")}
      ${cube(0, 1, 0, "#FF8000", "#cc5f00", "#ffb366")}
      ${cube(1, 1, 0, "#FF1A1A", "#c80f0f", "#ff8080")}
    </svg>`;
  }

  function starsRow(filled, total = 3) {
    let html = "";
    for (let i = 0; i < total; i += 1) {
      html += `<span class="mini-star${i < filled ? " is-on" : ""}">★</span>`;
    }
    return html;
  }

  function cardProgress(info) {
    if (info.id === "build") {
      const made = NB.progress.built.length;
      return `<span class="card-progress">Made ${made}/9 numbers</span>`;
    }
    const record = NB.gameRecord(info.id);
    const best = [1, 2, 3].map((level) => record.levelStars[level] || 0);
    const total = best.reduce((a, b) => a + b, 0);
    return `<span class="card-progress"><span class="mini-star${total ? " is-on" : ""}">★</span>${total}/9 stars</span>`;
  }

  function renderHome() {
    starCount.textContent = String(NB.progress.stars);
    NB.renderRewards();
    gameGrid.innerHTML = "";
    let lastSection = null;
    GAMES.forEach((info, index) => {
      const section = info.section || "numbers";
      if (section !== lastSection) {
        lastSection = section;
        gameGrid.appendChild(NB.el("h2", `grid-heading heading-${section}`, SECTIONS[section]));
      }
      const card = NB.el("button", "game-card");
      card.type = "button";
      card.dataset.game = info.id;
      card.style.setProperty("--card-color", info.color);
      card.style.animationDelay = `${index * 0.05}s`;
      card.appendChild(cardArt(info.id));
      const text = NB.el("div", "card-text");
      text.innerHTML = `<span class="card-title">${info.title}</span><span class="card-tagline">${info.tagline}</span>${cardProgress(info)}`;
      card.appendChild(text);
      if (index >= 2 && NB.gameRecord(info.id).plays === 0) {
        card.appendChild(NB.el("span", "new-tag", "NEW"));
      }
      if (NB.hasTrophy(info.id)) card.appendChild(NB.el("span", "card-trophy", "🏆"));
      gameGrid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------ level picker */

  NB.openGame = openLevels;

  function openLevels(id) {
    const info = gameInfo(id);
    if (!info) return;
    if (!info.levels) {
      startGame(id, 1);
      return;
    }
    const record = NB.gameRecord(id);
    levelTitle.textContent = info.title;
    levelTagline.textContent = info.tagline;
    levelArt.innerHTML = "";
    levelArt.appendChild(cardArt(id));
    levelArt.style.setProperty("--card-color", info.color);
    levelOptions.innerHTML = "";
    info.levels.forEach((level, index) => {
      const number = index + 1;
      const locked = !info.allUnlocked && !level.free && number > record.unlocked;
      const button = NB.el("button", `level-choice level-${number}${locked ? " is-locked" : ""}`);
      button.type = "button";
      button.dataset.level = String(number);
      button.disabled = locked;
      const best = record.levelStars[number] || 0;
      if (level.free) button.classList.add("is-free");
      button.innerHTML = `
        <span class="level-name">${locked ? "🔒 " : ""}${level.label}</span>
        <span class="level-sub">${locked ? "Get 2 stars on the level before to unlock" : level.sub}</span>
        <span class="level-stars">${level.free ? level.icon || "🧱" : starsRow(best)}</span>`;
      levelOptions.appendChild(button);
    });
    levelOverlay.dataset.game = id;
    levelRename.hidden = !["cubes", "town", "bonds"].includes(id);
    showOverlay(levelOverlay);
    NB.speak(info.title.replace("!", ""));
  }

  /* ------------------------------------------------------------------ results */

  NB.finishGame = ({ id, level, stars, detail }) => {
    const info = gameInfo(id);
    const record = NB.gameRecord(id);
    const previousBest = record.levelStars[level] || 0;
    const hadTrophy = NB.hasTrophy(id);
    record.levelStars[level] = Math.max(previousBest, stars);
    let unlockedLevel = null;
    if (info.levels && !info.allUnlocked && stars >= 2 && level === record.unlocked && level < rankedLevels(info)) {
      record.unlocked = level + 1;
      unlockedLevel = level + 1;
    }
    // Give everything now; the star animation below is only for show.
    const earned = NB.award(stars, id);
    NB.saveProgress();

    const titles = ["Keep going!", "Good try!", "Great job!", "Amazing!"];
    resultTitle.textContent = titles[stars];
    resultDetail.textContent = detail;
    resultStars.innerHTML = "";
    for (let i = 0; i < 3; i += 1) {
      resultStars.appendChild(NB.el("span", "result-star", "★"));
    }
    resultUnlock.hidden = !unlockedLevel;
    if (unlockedLevel) {
      resultUnlock.textContent = `🔓 ${info.levels[unlockedLevel - 1].label} unlocked!`;
    } else if (stars > previousBest && previousBest > 0) {
      resultUnlock.hidden = false;
      resultUnlock.textContent = "New best score!";
    }
    const nextLevel = info.levels && level < rankedLevels(info) && (info.allUnlocked || level + 1 <= record.unlocked) ? level + 1 : null;
    resultNext.hidden = !nextLevel || stars < 2;
    resultNext.dataset.level = nextLevel ? String(nextLevel) : "";

    const friend = NB.GAME_FRIEND[id] || "biscuit";
    resultFriend.innerHTML = "";
    resultFriend.classList.remove("is-cheering");
    resultFriend.appendChild(NB.friendSvg(friend, stars >= 2 ? "cheer" : "happy"));

    const rewardLine = NB.showResultRewards(earned, !hadTrophy && NB.hasTrophy(id) ? info.title : null);
    const friendLine = stars >= 2 ? `${NB.friendName(friend)} is so proud of you!` : `${NB.friendName(friend)} says, let's try again!`;

    showOverlay(resultOverlay);
    resultOverlay.querySelector(".overlay-card").scrollTop = 0;
    NB.speak(`${titles[stars]} You got ${stars} star${stars === 1 ? "" : "s"}! ${rewardLine || friendLine}`);
    if (stars >= 2) {
      resultTimers.push(window.setTimeout(() => NB.setFriendMood(resultFriend, friend, "cheer"), 450 + stars * 380));
    }

    const starEls = [...resultStars.children];
    starEls.forEach((star, index) => {
      if (index < stars) {
        resultTimers.push(
          window.setTimeout(() => {
            star.classList.add("is-on");
            NB.sfx.star(index);
            const center = NB.centerOf(star);
            NB.sparkle(center.x, center.y, 10);
          }, 450 + index * 380)
        );
      }
    });
    resultTimers.push(
      window.setTimeout(() => {
        NB.showStars();
        if (stars === 3 || earned.reachedGoal || earned.questDone) {
          NB.sfx.fanfare();
          const rect = resultOverlay.querySelector(".overlay-card").getBoundingClientRect();
          NB.confetti(rect.left + rect.width / 2, rect.top + 40, { count: 50, power: 1.3 });
        }
      }, 450 + stars * 380)
    );
  };

  /* ------------------------------------------------------------------ settings */

  function setGalaxyMode(enabled) {
    document.body.classList.toggle("galaxy-mode", enabled);
    themeToggle.setAttribute("aria-label", enabled ? "Switch to Day Mode" : "Switch to Galaxy Dark Mode");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", enabled ? "#0b0b1e" : "#9fdcff");
    try {
      localStorage.setItem("numberblocks-galaxy-mode", enabled ? "1" : "0");
    } catch {
      // Storage may be unavailable.
    }
  }

  function initializeTheme() {
    let stored = "0";
    try {
      stored = localStorage.getItem("numberblocks-galaxy-mode") || "0";
    } catch {
      stored = "0";
    }
    setGalaxyMode(stored === "1");
  }

  function renderSound() {
    document.body.classList.toggle("is-muted", !NB.progress.sound);
    soundToggle.setAttribute("aria-label", NB.progress.sound ? "Turn sound off" : "Turn sound on");
  }

  /* ------------------------------------------------------------------ events */

  gameGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-game]");
    if (!card) return;
    NB.audio();
    NB.sfx.tap();
    openLevels(card.dataset.game);
  });

  levelOptions.addEventListener("click", (event) => {
    const button = event.target.closest("[data-level]");
    if (!button || button.disabled) return;
    NB.sfx.tap();
    startGame(levelOverlay.dataset.game, Number(button.dataset.level));
  });

  levelRename.addEventListener("click", () => {
    NB.sfx.tap();
    NB.renameFriends();
    NB.renderFriendBand();
    NB.toast(`<strong>${[...NB.PUPS, "pip"].map((id) => NB.friendName(id)).join(", ").replace(/[<>&]/g, "")}</strong>`, 2600);
  });

  levelBack.addEventListener("click", () => {
    NB.sfx.tap();
    hideOverlay(levelOverlay);
    NB.stopSpeaking();
  });

  levelOverlay.addEventListener("click", (event) => {
    if (event.target === levelOverlay) hideOverlay(levelOverlay);
  });

  resultAgain.addEventListener("click", () => {
    NB.sfx.tap();
    startGame(current.id, current.level);
  });

  resultNext.addEventListener("click", () => {
    NB.sfx.tap();
    const level = Number(resultNext.dataset.level);
    if (level) startGame(current.id, level);
  });

  resultHome.addEventListener("click", () => {
    NB.sfx.tap();
    goHome();
  });

  document.querySelector("#resultPark").addEventListener("click", () => NB.openPark());

  homeButton.addEventListener("click", () => {
    NB.sfx.tap();
    goHome();
  });

  resetButton.addEventListener("click", () => {
    if (current.id) NB.gameHandlers[current.id]?.reset?.();
  });

  themeToggle.addEventListener("click", () => {
    NB.sfx.tap();
    setGalaxyMode(!document.body.classList.contains("galaxy-mode"));
  });

  soundToggle.addEventListener("click", () => {
    NB.progress.sound = !NB.progress.sound;
    NB.saveProgress();
    renderSound();
    if (NB.progress.sound) {
      NB.audio();
      NB.sfx.tap();
    } else {
      NB.stopSpeaking();
    }
  });

  // Stop the page from scrolling or zooming while dragging, but let menus scroll.
  function preventBrowserGesture(event) {
    if (event.type === "touchmove" && event.target.closest?.(".scroll-area")) return;
    event.preventDefault();
  }

  document.addEventListener("touchmove", preventBrowserGesture, { passive: false });
  document.addEventListener("gesturestart", preventBrowserGesture, { passive: false });
  document.addEventListener("dblclick", preventBrowserGesture, { passive: false });
  document.addEventListener("contextmenu", (event) => {
    if (!event.target.closest?.(".scroll-area")) event.preventDefault();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) NB.stopSpeaking();
  });

  initializeTheme();
  renderSound();
  renderLogo();
  renderFloaters();
  NB.showScreen("home");
  renderHome();
  NB.renderFriendBand();
})();
