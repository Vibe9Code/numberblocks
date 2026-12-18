/*
 * Quiz-style games that share one runner: 10 questions, big answer buttons,
 * no penalty for wrong taps (just try again), stars for first-try answers.
 *   count   – Count Me!       how many blocks / things?
 *   add     – Add It Up        join two blocks
 *   compare – Big or Small?    tap the bigger / smaller number
 *   train   – Number Train     find the missing number
 *   bonds   – Number Bonds     part-part-whole (Singapore maths), then "make 10"
 */
(() => {
  "use strict";

  const NB = window.NB;
  const QUESTIONS_PER_ROUND = 10;

  const dotsEl = document.querySelector("#quizDots");
  const promptEl = document.querySelector("#quizPromptText");
  const speakButton = document.querySelector("#quizSpeak");
  const visualEl = document.querySelector("#quizVisual");
  const choicesEl = document.querySelector("#quizChoices");
  const screen = document.querySelector("#quizScreen");
  const friendEl = document.querySelector("#quizFriend");

  /* The helper friend next to the question (Pip already sits in the bond pictures). */
  function quizFriend(mood) {
    const id = NB.GAME_FRIEND[run.id];
    const show = Boolean(id) && !run.game.hideHelper;
    friendEl.hidden = !show;
    if (show) NB.setFriendMood(friendEl, id, mood);
  }

  const THINGS = [
    { emoji: "🍎", name: "apples" },
    { emoji: "🍓", name: "strawberries" },
    { emoji: "⭐", name: "stars" },
    { emoji: "🐟", name: "fish" },
    { emoji: "🌸", name: "flowers" },
    { emoji: "🚗", name: "cars" },
    { emoji: "🐞", name: "ladybirds" },
    { emoji: "🍪", name: "cookies" },
    { emoji: "🎈", name: "balloons" },
    { emoji: "🦆", name: "ducks" },
    { emoji: "🐸", name: "frogs" },
    { emoji: "🍩", name: "doughnuts" },
  ];

  /* ------------------------------------------------------------------ visual helpers */

  function visualSize() {
    const rect = visualEl.getBoundingClientRect();
    return { width: Math.max(160, rect.width - 24), height: Math.max(120, rect.height - 24) };
  }

  /** A block (≤10) or tens-and-ones group (>10), sized to fit the box. */
  function blockVisual(value, width, height, maxUnit = 56) {
    if (value <= 10) {
      const shape = NB.getShape(value);
      const unit = NB.fitUnit(shape.columns, shape.rows, width, height, maxUnit);
      return NB.createBlock(value, { unit, preview: true });
    }
    const layout = NB.tensOnesLayout(value);
    const unit = NB.fitUnit(layout.columns, layout.rows, width, height, maxUnit);
    return NB.createTensOnes(value, unit);
  }

  function shapeSize(value) {
    if (value <= 10) {
      const shape = NB.getShape(value);
      return { columns: shape.columns, rows: shape.rows };
    }
    return NB.tensOnesLayout(value);
  }

  function labelled(child, label, className = "") {
    const wrap = NB.el("div", `labelled ${className}`.trim());
    const stand = NB.el("div", "labelled-stand");
    stand.appendChild(child);
    wrap.appendChild(stand);
    if (label !== null && label !== undefined) {
      const tag = NB.el("div", "labelled-tag", label);
      wrap.appendChild(tag);
    }
    return wrap;
  }

  /* ------------------------------------------------------------------ games */

  const GAMES = {
    count: {
      title: "Count Me!",
      makeQuestion(level, index) {
        const ranges = { 1: [1, 5], 2: [3, 10], 3: [11, 20] };
        const [min, max] = ranges[level];
        const answer = NB.randomInt(min, max);
        const useThings = index % 2 === 1;
        const thing = NB.pick(THINGS);
        const choiceCount = level === 1 ? 3 : 4;
        return {
          answer,
          prompt: useThings ? `How many ${thing.name}?` : "How many blocks?",
          say: useThings ? `How many ${thing.name}?` : "How many blocks?",
          choices: NB.makeChoices(answer, choiceCount, { min: 1, max: max + 2, spread: 2 }),
          render(container) {
            const { width, height } = visualSize();
            if (useThings) {
              container.appendChild(thingsGrid(answer, thing.emoji, width, height));
            } else {
              const stage = NB.el("div", "count-stage");
              stage.appendChild(blockVisual(answer, width, height * 0.92, 96));
              container.appendChild(stage);
            }
          },
          reveal(container) {
            const badge = NB.el("div", "answer-pop", answer);
            badge.style.setProperty("--c", NB.colorFor(answer));
            container.appendChild(badge);
            if (useThings) {
              container.querySelectorAll(".thing").forEach((thingEl, i) => {
                window.setTimeout(() => thingEl.classList.add("is-counted"), i * 40);
              });
            }
          },
        };
      },
    },

    add: {
      title: "Add It Up",
      makeQuestion(level) {
        const maxSum = { 1: 5, 2: 10, 3: 20 }[level];
        const minSum = { 1: 2, 2: 4, 3: 11 }[level];
        let a;
        let b;
        do {
          const sum = NB.randomInt(minSum, maxSum);
          a = NB.randomInt(1, Math.min(10, sum - 1));
          b = sum - a;
        } while (b < 1 || b > 10);
        const answer = a + b;
        return {
          answer,
          prompt: `${a} + ${b} = ?`,
          say: `What is ${a} plus ${b}?`,
          choices: NB.makeChoices(answer, level === 1 ? 3 : 4, { min: 1, max: maxSum + 2, spread: 2 }),
          render(container) {
            const { width, height } = visualSize();
            const sizes = [shapeSize(a), shapeSize(b), shapeSize(answer)];
            const columns = sizes.reduce((sum, s) => sum + s.columns, 0) + 3.4;
            const rows = Math.max(...sizes.map((s) => s.rows)) + 0.9;
            const unit = NB.fitUnit(columns, rows, width, height - 50, 64);
            const row = NB.el("div", "sum-row");
            row.style.setProperty("--u", `${unit}px`);
            row.appendChild(labelled(a <= 10 ? NB.createBlock(a, { unit, preview: true }) : NB.createTensOnes(a, unit), a));
            row.appendChild(NB.el("div", "sum-sign", "+"));
            row.appendChild(labelled(b <= 10 ? NB.createBlock(b, { unit, preview: true }) : NB.createTensOnes(b, unit), b));
            row.appendChild(NB.el("div", "sum-sign", "="));
            const mystery = NB.el("div", "mystery-box", "?");
            const answerSize = shapeSize(answer);
            mystery.style.width = `${Math.max(unit * 1.4, answerSize.columns * unit)}px`;
            mystery.style.height = `${Math.max(unit * 1.4, Math.min(answerSize.rows, 3) * unit)}px`;
            const slot = labelled(mystery, "?", "answer-slot");
            slot.dataset.unit = String(unit);
            row.appendChild(slot);
            container.appendChild(row);
          },
          reveal(container) {
            const slot = container.querySelector(".answer-slot");
            if (!slot) return;
            const unit = Number(slot.dataset.unit);
            const stand = slot.querySelector(".labelled-stand");
            stand.innerHTML = "";
            const block = answer <= 10 ? NB.createBlock(answer, { unit, preview: true }) : NB.createTensOnes(answer, unit);
            block.classList.add("is-arriving");
            stand.appendChild(block);
            slot.querySelector(".labelled-tag").textContent = String(answer);
            slot.classList.add("is-solved");
          },
        };
      },
    },

    compare: {
      title: "Big or Small?",
      choiceMode: "visual",
      makeQuestion(level, index) {
        const count = level === 1 ? 2 : 3;
        const ranges = { 1: [1, 10], 2: [1, 20], 3: [10, 99] };
        const [min, max] = ranges[level];
        const values = new Set();
        while (values.size < count) values.add(NB.randomInt(min, max));
        const list = [...values];
        const askBig = level === 1 ? index % 3 !== 2 : Math.random() < 0.5;
        const answer = askBig ? Math.max(...list) : Math.min(...list);
        const word = askBig ? "BIGGEST" : "SMALLEST";
        const pairWord = askBig ? "BIGGER" : "SMALLER";
        return {
          answer,
          prompt: count === 2 ? `Tap the ${pairWord} number` : `Tap the ${word} number`,
          say: count === 2 ? `Which number is ${pairWord.toLowerCase()}?` : `Which number is the ${word.toLowerCase()}?`,
          choices: list,
          render(container) {
            const { width, height } = visualSize();
            const row = NB.el("div", `compare-row count-${count}`);
            const cardWidth = (width - (count - 1) * 16) / count - 24;
            const cardHeight = height - 70;
            list.forEach((value) => {
              const card = NB.el("button", "compare-card");
              card.type = "button";
              card.dataset.choice = String(value);
              card.setAttribute("aria-label", String(value));
              const art = NB.el("div", "compare-art");
              if (level === 3) {
                const shape = NB.getShape(value);
                const unit = NB.fitUnit(shape.columns, shape.rows, cardWidth, cardHeight * 0.8, 70);
                art.appendChild(NB.createBlock(value, { unit, preview: true }));
              } else {
                // Same unit for every card so the size difference is honest.
                const tallest = Math.max(...list.map((v) => shapeSize(v).rows));
                const widest = Math.max(...list.map((v) => shapeSize(v).columns));
                const unit = NB.fitUnit(widest, tallest, cardWidth, cardHeight, 44);
                art.appendChild(value <= 10 ? NB.createBlock(value, { unit, preview: true }) : NB.createTensOnes(value, unit));
              }
              card.appendChild(art);
              card.appendChild(NB.el("div", "compare-number", value));
              card.style.setProperty("--c", NB.colorFor(value));
              row.appendChild(card);
            });
            container.appendChild(row);
          },
        };
      },
    },

    train: {
      title: "Number Train",
      makeQuestion(level) {
        let step = 1;
        let length = 4;
        let start;
        let backwards = false;
        if (level === 1) {
          start = NB.randomInt(1, 7);
        } else if (level === 2) {
          length = 5;
          start = NB.randomInt(1, 16);
          backwards = Math.random() < 0.25;
        } else {
          length = 5;
          step = NB.pick([2, 5, 10]);
          start = step * NB.randomInt(1, step === 10 ? 5 : 4);
        }
        let sequence = Array.from({ length }, (_, i) => start + i * step);
        if (backwards) sequence = sequence.reverse();
        const missingIndex = NB.randomInt(1, length - 1);
        const answer = sequence[missingIndex];
        const countWord = step === 1 ? (backwards ? "Counting down" : "Counting up") : `Counting in ${step}s`;
        return {
          answer,
          prompt: `${countWord}! Which number is missing?`,
          say: `${countWord}! Which number is missing?`,
          choices: NB.makeChoices(answer, level === 1 ? 3 : 4, { min: 1, max: 120, spread: 2, step }),
          render(container) {
            container.appendChild(buildTrain(sequence, missingIndex));
          },
          reveal(container) {
            const car = container.querySelector(".train-car.is-missing");
            if (car) {
              car.classList.remove("is-missing");
              car.classList.add("is-filled");
              car.style.setProperty("--c", NB.colorFor(answer));
              car.querySelector(".car-number").textContent = String(answer);
            }
            const train = container.querySelector(".train");
            window.setTimeout(() => {
              train?.classList.add("is-leaving");
              NB.sfx.choo();
            }, 450);
          },
        };
      },
    },

    bonds: {
      title: "Number Bonds",
      hideHelper: true,
      makeQuestion(level, index) {
        if (level === 3) return makeTenQuestion(index);
        const [min, max] = level === 1 ? [2, 5] : [6, 10];
        const whole = NB.randomInt(min, max);
        const a = NB.randomInt(1, whole - 1);
        const b = whole - a;
        const askWhole = index % 4 === 3;
        const missing = askWhole ? "whole" : Math.random() < 0.5 ? "a" : "b";
        const answer = missing === "whole" ? whole : missing === "a" ? a : b;
        const known = missing === "a" ? b : a;
        const thing = NB.pick(BOND_THINGS);
        const bond = { whole, a, b, missing, emoji: thing.emoji };
        return {
          answer,
          prompt: askWhole ? `${a} and ${b} make ?` : `${whole} is ${known} and ?`,
          say: askWhole
            ? `${NB.friendName("pip")} has ${a} ${thing.name} here, and ${b} ${thing.name} there. How many altogether?`
            : `${NB.friendName("pip")} has ${whole} ${thing.name}. ${known} are in one circle. How many are in the other circle?`,
          choices: NB.makeChoices(answer, 3, { min: 1, max: max + 1, spread: 2 }),
          render(container) {
            const { width, height } = visualSize();
            container.appendChild(bondDiagram(bond, width, height));
          },
          reveal(container) {
            const circle = container.querySelector(".bond-circle.is-missing");
            if (circle) fillBondCircle(circle, answer, thing.emoji);
            cheerPip(container);
          },
        };
      },
    },
  };

  const BOND_THINGS = [
    { emoji: "🍎", name: "apples" },
    { emoji: "🍓", name: "strawberries" },
    { emoji: "🍪", name: "cookies" },
    { emoji: "🌼", name: "flowers" },
    { emoji: "🧁", name: "cupcakes" },
    { emoji: "🎈", name: "balloons" },
    { emoji: "🍊", name: "oranges" },
    { emoji: "🦴", name: "dog bones" },
  ];

  function pipHolder(mood = "happy") {
    const holder = NB.el("div", "bond-pip");
    holder.appendChild(NB.friendSvg("pip", mood));
    return holder;
  }

  function cheerPip(container) {
    const holder = container.querySelector(".bond-pip");
    if (holder) NB.setFriendMood(holder, "pip", "cheer");
  }

  function fillBondCircle(circle, value, emoji) {
    circle.classList.remove("is-missing");
    circle.classList.add("is-filled");
    circle.innerHTML = "";
    circle.appendChild(NB.el("span", "bond-num", value));
    const things = NB.el("div", "bond-things");
    for (let i = 0; i < value; i += 1) {
      const item = NB.el("span", "bond-thing", emoji);
      item.style.animationDelay = `${i * 60}ms`;
      things.appendChild(item);
    }
    circle.appendChild(things);
  }

  /** Singapore-style number bond: a whole on top, two parts below. */
  function bondDiagram({ whole, a, b, missing, emoji }, width, height) {
    const size = Math.min(width, height * 1.25, 560);
    const wrap = NB.el("div", "bond");
    wrap.style.width = `${size}px`;
    wrap.style.height = `${size * 0.8}px`;
    wrap.style.setProperty("--bond", `${size}px`);
    wrap.innerHTML = `<svg class="bond-lines" viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true">
        <line x1="50" y1="22" x2="21" y2="58" /><line x1="50" y1="22" x2="79" y2="58" /></svg>`;
    [
      ["whole", whole],
      ["a", a],
      ["b", b],
    ].forEach(([part, value]) => {
      const circle = NB.el("div", `bond-circle part-${part}`);
      circle.style.setProperty("--c", NB.colorFor(value));
      if (part === missing) {
        circle.classList.add("is-missing");
        circle.appendChild(NB.el("span", "bond-num", "?"));
      } else {
        fillBondCircle(circle, value, emoji);
        circle.classList.remove("is-filled");
      }
      wrap.appendChild(circle);
    });
    wrap.appendChild(pipHolder(missing === "whole" ? "happy" : "think"));
    return wrap;
  }

  /** Level 3: ten frame – how many more to make 10? */
  function makeTenQuestion(index) {
    const have = NB.randomInt(index < 3 ? 5 : 1, 9);
    const answer = 10 - have;
    return {
      answer,
      prompt: "How many more to make 10?",
      say: `${NB.friendName("pip")} has ${have}. How many more to make 10?`,
      choices: NB.makeChoices(answer, 3, { min: 1, max: 9, spread: 2 }),
      render(container) {
        const { width, height } = visualSize();
        const wrap = NB.el("div", "make-ten");
        const cell = Math.floor(Math.min((width - 40) / 5.6, (height - 110) / 2.4, 84));
        wrap.style.setProperty("--cell", `${cell}px`);
        const frame = NB.el("div", "ten-frame");
        for (let i = 0; i < 10; i += 1) {
          const slot = NB.el("div", "tf-cell");
          if (i < have) {
            const dot = NB.el("span", "tf-dot");
            dot.style.animationDelay = `${i * 50}ms`;
            slot.appendChild(dot);
          }
          frame.appendChild(slot);
        }
        wrap.appendChild(frame);
        const eq = NB.el("div", "bond-eq");
        eq.innerHTML = `<span class="eq-have">${have}</span> + <span class="eq-missing">?</span> = <span class="eq-ten">10</span>`;
        wrap.appendChild(eq);
        wrap.appendChild(pipHolder("think"));
        container.appendChild(wrap);
      },
      reveal(container) {
        const empties = [...container.querySelectorAll(".tf-cell")].filter((slot) => !slot.firstChild);
        empties.forEach((slot, i) => {
          const dot = NB.el("span", "tf-dot is-new");
          dot.style.animationDelay = `${i * 90}ms`;
          slot.appendChild(dot);
        });
        const missingEl = container.querySelector(".eq-missing");
        if (missingEl) {
          missingEl.textContent = String(answer);
          missingEl.classList.add("is-solved");
        }
        cheerPip(container);
      },
    };
  }

  function thingsGrid(count, emoji, width, height) {
    const grid = NB.el("div", "things-grid");
    const perRow = count > 10 ? 10 : 5;
    const rows = Math.ceil(count / perRow);
    const size = Math.floor(Math.min(width / (perRow * 1.25), height / (rows * 1.3), 76));
    grid.style.setProperty("--thing-size", `${size}px`);
    grid.style.gridTemplateColumns = `repeat(${Math.min(perRow, count)}, auto)`;
    for (let i = 0; i < count; i += 1) {
      const thing = NB.el("span", "thing", emoji);
      thing.style.animationDelay = `${i * 35}ms`;
      grid.appendChild(thing);
    }
    return grid;
  }

  function buildTrain(sequence, missingIndex) {
    const track = NB.el("div", "train-track");
    const train = NB.el("div", "train");
    const engine = NB.el("div", "train-engine");
    engine.innerHTML = `
      <svg viewBox="0 0 120 100" aria-hidden="true">
        <rect x="70" y="10" width="40" height="52" rx="6" fill="#E2363C" stroke="#7a1b1f" stroke-width="3"/>
        <rect x="78" y="18" width="24" height="20" rx="4" fill="#bfe9ff" stroke="#7a1b1f" stroke-width="3"/>
        <rect x="10" y="34" width="64" height="40" rx="8" fill="#3399FF" stroke="#174a87" stroke-width="3"/>
        <rect x="20" y="16" width="14" height="20" rx="3" fill="#444" stroke="#222" stroke-width="3"/>
        <rect x="4" y="62" width="110" height="14" rx="6" fill="#FFE600" stroke="#9a8a00" stroke-width="3"/>
        <circle cx="28" cy="82" r="12" fill="#333" stroke="#111" stroke-width="3"/>
        <circle cx="28" cy="82" r="4" fill="#ccc"/>
        <circle cx="88" cy="82" r="12" fill="#333" stroke="#111" stroke-width="3"/>
        <circle cx="88" cy="82" r="4" fill="#ccc"/>
        <circle cx="84" cy="27" r="3.5" fill="#111"/>
        <circle cx="94" cy="27" r="3.5" fill="#111"/>
        <path d="M 82 33 Q 89 38 96 33" stroke="#111" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </svg>
      <div class="smoke s1"></div><div class="smoke s2"></div><div class="smoke s3"></div>`;
    train.appendChild(engine);
    sequence.forEach((value, index) => {
      const car = NB.el("div", "train-car");
      const number = NB.el("span", "car-number", index === missingIndex ? "?" : value);
      car.appendChild(number);
      car.appendChild(NB.el("span", "wheel left"));
      car.appendChild(NB.el("span", "wheel right"));
      if (index === missingIndex) {
        car.classList.add("is-missing");
      } else {
        car.style.setProperty("--c", NB.colorFor(value));
      }
      train.appendChild(car);
    });
    track.appendChild(train);
    track.appendChild(NB.el("div", "rails"));
    return track;
  }

  /* ------------------------------------------------------------------ runner */

  const run = {
    id: null,
    game: null,
    level: 1,
    index: 0,
    firstTry: 0,
    tries: 0,
    question: null,
    locked: false,
    results: [],
    timers: [],
    active: false,
  };

  function later(fn, ms) {
    const id = window.setTimeout(() => {
      run.timers = run.timers.filter((t) => t !== id);
      if (run.active) fn();
    }, ms);
    run.timers.push(id);
  }

  function renderDots() {
    dotsEl.innerHTML = "";
    for (let i = 0; i < QUESTIONS_PER_ROUND; i += 1) {
      const result = run.results[i];
      const dot = NB.el("span", "quiz-dot");
      if (result === "first") dot.classList.add("is-gold");
      if (result === "later") dot.classList.add("is-silver");
      if (i === run.index && result === undefined) dot.classList.add("is-current");
      dotsEl.appendChild(dot);
    }
  }

  function showQuestion() {
    run.question = run.game.makeQuestion(run.level, run.index);
    run.tries = 0;
    run.locked = false;
    promptEl.textContent = run.question.prompt;
    quizFriend("happy");
    visualEl.innerHTML = "";
    choicesEl.innerHTML = "";
    screen.classList.toggle("visual-choices", run.game.choiceMode === "visual");
    renderDots();

    const scene = NB.el("div", "quiz-scene");
    visualEl.appendChild(scene);
    run.question.render(scene);
    scene.classList.add("is-entering");

    if (run.game.choiceMode !== "visual") {
      const { choiceView, choiceLabel } = run.question;
      run.question.choices.forEach((value) => {
        const button = NB.el("button", "choice-button", choiceView ? null : value);
        button.type = "button";
        button.dataset.choice = String(value);
        if (choiceView) {
          // Picture answers (shapes, friends, treasures…): the value is just an index.
          button.classList.add("is-picture");
          button.appendChild(choiceView(value));
          button.setAttribute("aria-label", choiceLabel ? choiceLabel(value) : String(value));
        } else {
          button.style.setProperty("--c", NB.colorFor(value));
        }
        choicesEl.appendChild(button);
      });
    }

    NB.speak(run.question.say);
  }

  function handleChoice(event) {
    const button = event.target.closest("[data-choice]");
    if (!button || !run.active || run.locked || button.disabled) return;
    NB.audio();
    const value = Number(button.dataset.choice);
    const center = NB.centerOf(button);

    if (value === run.question.answer) {
      run.locked = true;
      const first = run.tries === 0;
      if (first) run.firstTry += 1;
      run.results[run.index] = first ? "first" : "later";
      button.classList.add("is-correct");
      quizFriend("cheer");
      NB.sfx.correct();
      NB.confetti(center.x, center.y, { count: first ? 30 : 18, power: 0.8 });
      NB.speak(`${NB.pick(NB.PRAISE)} ${run.question.sayAnswer ?? value}!`);
      run.question.reveal?.(visualEl.querySelector(".quiz-scene"));
      renderDots();
      later(() => {
        run.index += 1;
        if (run.index >= QUESTIONS_PER_ROUND) {
          finish();
        } else {
          showQuestion();
        }
      }, run.question.revealMs ?? (run.question.reveal && run.id === "train" ? 1900 : 1500));
    } else {
      run.tries += 1;
      button.classList.add("is-wrong");
      button.disabled = true;
      quizFriend("think");
      NB.sfx.wrong();
      NB.speak(run.tries >= 2 ? run.question.hint || "Have another look!" : "Try again!");
    }
  }

  function finish() {
    run.active = false;
    const stars = run.firstTry >= 9 ? 3 : run.firstTry >= 6 ? 2 : 1;
    NB.finishGame({
      id: run.id,
      level: run.level,
      stars,
      detail: `${run.firstTry} of ${QUESTIONS_PER_ROUND} right on the first try.`,
    });
  }

  function start(id, level) {
    stop();
    run.id = id;
    run.game = GAMES[id];
    run.level = level || 1;
    run.index = 0;
    run.firstTry = 0;
    run.results = [];
    run.active = true;
    NB.showScreen("quiz");
    // Wait a frame so the screen has its real size before drawing.
    requestAnimationFrame(() => {
      if (run.active) showQuestion();
    });
  }

  function stop() {
    run.active = false;
    run.timers.forEach((id) => window.clearTimeout(id));
    run.timers = [];
    visualEl.innerHTML = "";
    choicesEl.innerHTML = "";
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!run.active || run.locked || !run.question) return;
      const scene = visualEl.querySelector(".quiz-scene");
      if (!scene) return;
      scene.innerHTML = "";
      run.question.render(scene);
    }, 150);
  });

  choicesEl.addEventListener("click", handleChoice);
  visualEl.addEventListener("click", handleChoice);
  speakButton.addEventListener("click", () => {
    if (run.question) NB.speak(run.question.say);
  });

  Object.keys(GAMES).forEach((id) => {
    NB.registerGame(id, { start: (level) => start(id, level), stop });
  });

  /* Other files (think.js) add more games that use this same runner. */
  NB.quizKit = { visualSize, thingsGrid, THINGS };
  NB.addQuizGame = (id, game) => {
    GAMES[id] = game;
    NB.registerGame(id, { start: (level) => start(id, level), stop });
  };
})();
