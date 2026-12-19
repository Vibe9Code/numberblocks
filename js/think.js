/*
 * "Think & Solve" games: the kinds of thinking questions asked in K2/K3
 * entrance assessments, built from scratch with our own friends.
 *   story   – Story Sums        add on, take away, how many more, groups, hidden part
 *   pattern – Pattern Detective  repeating patterns, magic grids, friend puzzles, turning arrows
 *   shapes  – Shape Spotter      count shapes, hidden triangles, follow the tangled lines
 *   measure – Weigh & Measure    seesaws, measuring with units, above / below / between
 * All use the quiz runner in quiz.js (10 questions, big answer buttons, stars).
 */
(() => {
  "use strict";

  const NB = window.NB;
  const SVG_NS = NB.SVG_NS;
  const kit = NB.quizKit;

  /* ------------------------------------------------------------------ shared helpers */

  const friendIds = () => [...NB.PUPS, "pip"];
  const nameOf = (id) => NB.friendName(id);
  const FRIEND_COLOR = { biscuit: "#E2363C", pepper: "#2F8CFF", mochi: "#FF5FAE", pip: "#2FB58B" };

  function twoFriends() {
    const [a, b] = NB.shuffle(friendIds());
    return [a, b];
  }

  function svg(viewBox, className, inner) {
    const node = document.createElementNS(SVG_NS, "svg");
    node.setAttribute("viewBox", viewBox);
    node.setAttribute("class", className);
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = inner;
    NB.lockSvg(node);
    return node;
  }

  /** A friend drawn inside another SVG. */
  function friendInSvg(id, x, y, size, mood = "happy") {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100" overflow="visible">${NB.friendSvg(id, mood).innerHTML}</svg>`;
  }

  function friendFigure(id, mood = "happy", className = "story-friend") {
    const holder = NB.el("div", className);
    holder.appendChild(NB.friendSvg(id, mood));
    return holder;
  }

  /** Number answers: the right one, then likely mistakes, then neighbours. */
  function numberChoices(answer, traps = [], count = 3) {
    const set = new Set([answer]);
    NB.shuffle(traps).forEach((value) => {
      if (set.size < count && Number.isInteger(value) && value >= 1 && value <= 30) set.add(value);
    });
    let step = 1;
    while (set.size < count) {
      if (answer + step <= 30) set.add(answer + step);
      if (set.size < count && answer - step >= 1) set.add(answer - step);
      step += 1;
    }
    return NB.shuffle([...set]);
  }

  /** Picture answers: values are indexes into `options`. */
  function pictureChoices(options, correctIndex) {
    const order = NB.shuffle(options.map((_, i) => i));
    return {
      choices: order,
      answer: correctIndex,
      choiceView: (value) => tokenEl(options[value]),
      choiceLabel: (value) => options[value].name,
    };
  }

  function later(fn, ms) {
    window.setTimeout(fn, ms);
  }

  function countAlong(elements, stepMs = 220) {
    elements.forEach((element, index) => {
      later(() => {
        element.dataset.n = String(index + 1);
        element.classList.add("is-counted");
      }, index * stepMs);
    });
  }

  /* ------------------------------------------------------------------ tokens (pictures) */

  const COLORS = {
    red: "#FF4D4D",
    blue: "#3D9BFF",
    yellow: "#FFD23F",
    green: "#4CC86A",
    purple: "#A974FF",
    pink: "#FF7EB6",
    orange: "#FF9433",
  };

  function starPoints(cx, cy, outer, inner) {
    const points = [];
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      points.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
    }
    return points.join(" ");
  }

  /** A shape inside a 100×100 box. */
  function shapeMarkup(shape, color, stroke = "rgba(0,0,0,0.28)") {
    const paint = `fill="${color}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"`;
    switch (shape) {
      case "circle":
        return `<circle cx="50" cy="50" r="40" ${paint}/>`;
      case "square":
        return `<rect x="14" y="14" width="72" height="72" rx="4" ${paint}/>`;
      case "triangle":
        return `<path d="M 50 9 L 92 86 L 8 86 Z" ${paint}/>`;
      case "star":
        return `<polygon points="${starPoints(50, 53, 44, 19)}" ${paint}/>`;
      case "heart":
        return `<path d="M 50 88 C 18 66 6 48 10 31 C 14 15 36 10 50 27 C 64 10 86 15 90 31 C 94 48 82 66 50 88 Z" ${paint}/>`;
      default:
        return `<path d="M 50 8 L 90 50 L 50 92 L 10 50 Z" ${paint}/>`;
    }
  }

  /* Where to put a small shape so it sits nicely inside a bigger one. */
  const INNER_CENTER = { circle: [50, 50], square: [50, 50], triangle: [50, 62], star: [50, 55], heart: [50, 46], diamond: [50, 50] };

  function comboMarkup(outer, inner) {
    const [cx, cy] = INNER_CENTER[outer.shape];
    const scale = outer.shape === "triangle" || outer.shape === "star" ? 0.36 : 0.46;
    return `${shapeMarkup(outer.shape, outer.color)}
      <g transform="translate(${cx - 50 * scale} ${cy - 50 * scale}) scale(${scale})">${shapeMarkup(inner.shape, inner.color, "rgba(0,0,0,0.35)")}</g>`;
  }

  function butterflyMarkup(color) {
    return `<g>
      <ellipse cx="31" cy="36" rx="22" ry="20" fill="${color}" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" transform="rotate(-20 31 36)"/>
      <ellipse cx="69" cy="36" rx="22" ry="20" fill="${color}" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" transform="rotate(20 69 36)"/>
      <ellipse cx="35" cy="68" rx="15" ry="14" fill="${color}" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" transform="rotate(25 35 68)"/>
      <ellipse cx="65" cy="68" rx="15" ry="14" fill="${color}" stroke="rgba(0,0,0,0.3)" stroke-width="2.5" transform="rotate(-25 65 68)"/>
      <circle cx="31" cy="36" r="7" fill="rgba(255,255,255,0.55)"/><circle cx="69" cy="36" r="7" fill="rgba(255,255,255,0.55)"/>
      <rect x="46" y="22" width="8" height="60" rx="4" fill="#4a3426"/>
      <path d="M 48 24 Q 40 10 34 9 M 52 24 Q 60 10 66 9" fill="none" stroke="#4a3426" stroke-width="2.5" stroke-linecap="round"/>
    </g>`;
  }

  function arrowMarkup(dir) {
    return `<g transform="rotate(${dir * 90} 50 50)">
      <path d="M 50 10 L 84 48 L 62 48 L 62 90 L 38 90 L 38 48 L 16 48 Z" fill="#3D9BFF" stroke="#1d5fae" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="50" cy="40" r="5" fill="#fff"/>
    </g>`;
  }

  /**
   * token: { type: "emoji", e } | { type: "shape", shape, color } | { type: "combo", outer, inner }
   *      | { type: "bfly", color } | { type: "friend", id } | { type: "arrow", dir }  (+ name for speech)
   */
  function tokenEl(token) {
    const holder = NB.el("span", `token token-${token.type}`);
    switch (token.type) {
      case "emoji":
        holder.textContent = token.e;
        break;
      case "shape":
        holder.appendChild(svg("0 0 100 100", "token-svg", shapeMarkup(token.shape, token.color)));
        break;
      case "combo":
        holder.appendChild(svg("0 0 100 100", "token-svg", comboMarkup(token.outer, token.inner)));
        break;
      case "bfly":
        holder.appendChild(svg("0 0 100 100", "token-svg", butterflyMarkup(token.color)));
        break;
      case "arrow":
        holder.appendChild(svg("0 0 100 100", "token-svg", arrowMarkup(token.dir)));
        break;
      case "friend":
        holder.appendChild(NB.friendSvg(token.id, "happy"));
        break;
      default:
        break;
    }
    return holder;
  }

  /* ================================================================== STORY SUMS */

  const STORY_ITEMS = [
    { e: "🍰", one: "cake", many: "cakes", food: true },
    { e: "🍦", one: "ice cream", many: "ice creams", food: true },
    { e: "🍪", one: "cookie", many: "cookies", food: true },
    { e: "🍎", one: "apple", many: "apples", food: true },
    { e: "🍓", one: "strawberry", many: "strawberries", food: true },
    { e: "🧁", one: "cupcake", many: "cupcakes", food: true },
    { e: "🍩", one: "doughnut", many: "doughnuts", food: true },
    { e: "🎈", one: "balloon", many: "balloons", away: "fly away" },
    { e: "🐟", one: "fish", many: "fish", away: "swim away" },
    { e: "🦆", one: "duck", many: "ducks", away: "waddle away" },
    { e: "🌸", one: "flower", many: "flowers" },
    { e: "⭐", one: "star", many: "stars" },
  ];

  const say = (n, item) => `${n} ${n === 1 ? item.one : item.many}`;

  function itemSpan(item, className = "") {
    return NB.el("span", `story-item ${className}`.trim(), item.e);
  }

  const isPortrait = () => {
    const { width, height } = kit.visualSize();
    return height > width * 1.05;
  };

  function storySize(container, columns, rows, max = 78) {
    const { width, height } = kit.visualSize();
    const size = Math.floor(Math.min((width - 24) / (columns * 1.16), (height - 24) / (rows * 1.3), max));
    container.style.setProperty("--it", `${Math.max(26, size)}px`);
  }

  function storyGroup(friend, count, item, className = "", perRow = 4) {
    const group = NB.el("div", `story-group ${className}`.trim());
    group.appendChild(friendFigure(friend));
    const items = NB.el("div", "story-items");
    items.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(count, perRow))}, var(--it))`;
    for (let i = 0; i < count; i += 1) items.appendChild(itemSpan(item));
    group.appendChild(items);
    return group;
  }

  function joinQuestion(index) {
    const max = index < 4 ? 5 : 8;
    const total = NB.randomInt(3, max);
    const a = NB.randomInt(1, total - 1);
    const b = total - a;
    const [A, B] = twoFriends();
    const item = NB.pick(STORY_ITEMS);
    return {
      answer: total,
      choices: numberChoices(total, [a, b, total + 1, total - 1]),
      prompt: `${nameOf(A)} has ${say(a, item)}. ${nameOf(B)} brings ${b} more. How many now?`,
      say: `${nameOf(A)} has ${say(a, item)}. ${nameOf(B)} brings ${b} more. How many ${item.many} are there now?`,
      sayAnswer: `${a} and ${b} make ${total}`,
      hint: `Count all the ${item.many} together!`,
      render(container) {
        const story = NB.el("div", "story story-join");
        if (isPortrait()) {
          story.classList.add("is-column");
          storySize(story, Math.min(Math.max(a, b), 4) + 2, Math.ceil(a / 4) + Math.ceil(b / 4) + 2.4);
        } else {
          storySize(story, Math.min(a, 4) + Math.min(b, 4) + 1.4, Math.ceil(Math.max(a, b) / 4) + 2);
        }
        story.appendChild(storyGroup(A, a, item));
        story.appendChild(NB.el("div", "story-sign", "+"));
        story.appendChild(storyGroup(B, b, item, "is-arriving"));
        container.appendChild(story);
      },
      reveal(container) {
        countAlong([...container.querySelectorAll(".story-item")]);
      },
      revealMs: 1300 + total * 220,
    };
  }

  function awayQuestion(index) {
    const max = index < 4 ? 5 : 8;
    const total = NB.randomInt(3, max);
    const gone = NB.randomInt(1, total - 1);
    const left = total - gone;
    const [A] = twoFriends();
    const item = NB.pick(STORY_ITEMS.filter((thing) => thing.food || thing.away));
    const action = item.away ? `${gone} ${item.away}` : `${nameOf(A)} eats ${gone}`;
    return {
      answer: left,
      choices: numberChoices(left, [total, gone, left + 1]),
      prompt: `There are ${say(total, item)}. ${action[0].toUpperCase()}${action.slice(1)}. How many are left?`,
      say: `There are ${say(total, item)}. ${action}. How many ${item.many} are left?`,
      sayAnswer: `${total} take away ${gone} is ${left}`,
      hint: `Count the ${item.many} that are still here!`,
      render(container) {
        const story = NB.el("div", "story story-away");
        storySize(story, Math.min(total, 4) + 0.4, Math.ceil(total / 4) + 2);
        const group = storyGroup(A, total, item);
        [...group.querySelectorAll(".story-item")].slice(left).forEach((thing) => thing.classList.add("is-leaving"));
        story.appendChild(group);
        container.appendChild(story);
      },
      reveal(container) {
        countAlong([...container.querySelectorAll(".story-item:not(.is-leaving)")]);
      },
      revealMs: 1300 + left * 220,
    };
  }

  function compareQuestion(index) {
    const big = NB.randomInt(3, index < 5 ? 6 : 8);
    const diff = NB.randomInt(1, Math.min(3, big - 1));
    const small = big - diff;
    const [A, B] = twoFriends();
    const item = NB.pick(STORY_ITEMS);
    const fewer = index >= 5 && index % 2 === 1;
    const question = fewer ? `How many fewer does ${nameOf(B)} have?` : `How many more does ${nameOf(A)} have?`;
    const bigOnTop = Math.random() < 0.5;
    return {
      answer: diff,
      choices: numberChoices(diff, [big, small, diff + 1]),
      prompt: `${nameOf(A)} has ${say(big, item)}. ${nameOf(B)} has ${small}. ${question}`,
      say: `${nameOf(A)} has ${say(big, item)}. ${nameOf(B)} has ${say(small, item)}. ${question}`,
      sayAnswer: fewer ? `${nameOf(B)} has ${diff} fewer` : `${nameOf(A)} has ${diff} more`,
      hint: "Match them up in pairs. Count the ones with no partner!",
      render(container) {
        const story = NB.el("div", "story story-compare");
        storySize(story, big + 1.6, 3);
        story.style.setProperty("--cols", String(big));
        const rows = bigOnTop ? [[A, big], [B, small]] : [[B, small], [A, big]];
        rows.forEach(([friend, count], rowIndex) => {
          const fig = friendFigure(friend, "happy", "story-friend small");
          fig.style.gridRow = String(rowIndex + 1);
          story.appendChild(fig);
          for (let i = 0; i < count; i += 1) {
            const thing = itemSpan(item, count === big ? "row-big" : "row-small");
            thing.style.gridRow = String(rowIndex + 1);
            thing.style.gridColumn = String(i + 2);
            thing.dataset.col = String(i);
            story.appendChild(thing);
          }
        });
        container.appendChild(story);
      },
      reveal(container) {
        const story = container.querySelector(".story-compare");
        const line = NB.el("div", "match-line");
        line.style.gridColumn = String(small + 2);
        story.appendChild(line);
        story.querySelectorAll(".story-item").forEach((thing) => {
          if (Number(thing.dataset.col) < small) thing.classList.add("is-matched");
        });
        countAlong([...story.querySelectorAll(".story-item.row-big")].filter((thing) => Number(thing.dataset.col) >= small), 320);
      },
      revealMs: 1600 + diff * 320,
    };
  }

  function groupsQuestion(index) {
    let groups;
    let each;
    do {
      groups = NB.randomInt(2, index < 4 ? 3 : 4);
      each = NB.randomInt(2, 3);
    } while (groups === 2 && each === 2);
    const total = groups * each;
    const item = NB.pick(STORY_ITEMS.filter((thing) => thing.food));
    const steps = Array.from({ length: groups }, (_, i) => each * (i + 1));
    return {
      answer: total,
      choices: numberChoices(total, [groups, each, groups + each, total + each]),
      prompt: `There are ${groups} plates. Each plate has ${say(each, item)}. How many ${item.many} in all?`,
      say: `There are ${groups} plates. Each plate has ${say(each, item)}. How many ${item.many} are there in all?`,
      sayAnswer: `${steps.join(", ")}. ${total} ${item.many}`,
      hint: `Count every ${item.one} on every plate!`,
      render(container) {
        const story = NB.el("div", "story story-groups");
        const { width, height } = kit.visualSize();
        let plate = 0;
        let columns = groups;
        for (let cols = 1; cols <= groups; cols += 1) {
          const rows = Math.ceil(groups / cols);
          const size = Math.floor(Math.min((width - 20) / (cols * 1.1), (height - 20) / (rows * 1.1), 190));
          if (size > plate) {
            plate = size;
            columns = cols;
          }
        }
        story.style.setProperty("--plate", `${plate}px`);
        story.style.maxWidth = `${columns * (plate + 14)}px`;
        for (let g = 0; g < groups; g += 1) {
          const dish = NB.el("div", "plate");
          for (let i = 0; i < each; i += 1) dish.appendChild(itemSpan(item));
          story.appendChild(dish);
        }
        container.appendChild(story);
      },
      reveal(container) {
        countAlong([...container.querySelectorAll(".story-item")], 200);
      },
      revealMs: 1300 + total * 200,
    };
  }

  function hiddenQuestion() {
    const total = NB.randomInt(6, 10);
    const hidden = NB.randomInt(2, Math.min(5, total - 2));
    const shown = total - hidden;
    const item = NB.pick(STORY_ITEMS.filter((thing) => !thing.away));
    return {
      answer: hidden,
      choices: numberChoices(hidden, [shown, total, hidden + 1]),
      prompt: `There are ${total} ${item.many} in all. Some are under the blanket. How many are hiding?`,
      say: `There are ${total} ${item.many} in all. Some are hiding under the blanket. How many are hiding?`,
      sayAnswer: `${shown} and ${hidden} make ${total}`,
      hint: `Count on from ${shown}, all the way to ${total}!`,
      render(container) {
        const story = NB.el("div", "story story-hidden");
        storySize(story, 5.4, Math.ceil(total / 5) + 1.4);
        story.appendChild(NB.el("div", "story-total", `${item.e} ${total} in all`));
        const row = NB.el("div", "story-items wide");
        for (let i = 0; i < shown; i += 1) row.appendChild(itemSpan(item));
        const spot = NB.el("div", "hide-spot");
        for (let i = 0; i < hidden; i += 1) spot.appendChild(itemSpan(item, "is-hidden-item"));
        const blanket = NB.el("div", "blanket", "?");
        spot.appendChild(blanket);
        row.appendChild(spot);
        story.appendChild(row);
        container.appendChild(story);
      },
      reveal(container) {
        container.querySelector(".blanket")?.classList.add("is-lifted");
        countAlong([...container.querySelectorAll(".is-hidden-item")], 300);
      },
      revealMs: 1500 + hidden * 300,
    };
  }

  /* ================================================================== PATTERN DETECTIVE */

  const EMOJI_SETS = [
    [{ e: "🍎", name: "apple" }, { e: "🍌", name: "banana" }, { e: "🍇", name: "grapes" }],
    [{ e: "🐶", name: "puppy" }, { e: "🐱", name: "kitten" }, { e: "🐰", name: "bunny" }],
    [{ e: "☀️", name: "sun" }, { e: "🌙", name: "moon" }, { e: "⭐", name: "star" }],
    [{ e: "🚗", name: "car" }, { e: "🚌", name: "bus" }, { e: "🚲", name: "bike" }],
    [{ e: "🍓", name: "strawberry" }, { e: "🍋", name: "lemon" }, { e: "🍉", name: "watermelon" }],
  ];
  const SHAPES = ["circle", "square", "triangle", "star", "heart"];

  function patternSet() {
    const kind = NB.randomInt(0, 3);
    const colorNames = NB.shuffle(Object.keys(COLORS)).slice(0, 3);
    if (kind === 0) {
      return NB.pick(EMOJI_SETS).map((t) => ({ type: "emoji", ...t }));
    }
    if (kind === 1) {
      return colorNames.map((c) => ({ type: "bfly", color: COLORS[c], name: `${c} butterfly` }));
    }
    if (kind === 2) {
      const shape = NB.pick(SHAPES);
      return colorNames.map((c) => ({ type: "shape", shape, color: COLORS[c], name: `${c} ${shape}` }));
    }
    const shapes = NB.shuffle(SHAPES).slice(0, 3);
    return shapes.map((shape, i) => ({ type: "shape", shape, color: COLORS[colorNames[i]], name: shape }));
  }

  function cellSize(container, columns, rows, max = 96) {
    const { width, height } = kit.visualSize();
    const size = Math.floor(Math.min((width - 16) / (columns * 1.14), (height - 16) / (rows * 1.14), max));
    container.style.setProperty("--cell", `${size}px`);
  }

  function repeatQuestion(index) {
    const units = index < 3 ? ["AB", "ABC"] : ["AB", "ABC", "AAB", "ABB", "ABC"];
    const unit = NB.pick(units);
    const set = patternSet();
    const length = unit.length === 2 ? 8 : 9;
    const sequence = Array.from({ length }, (_, i) => "ABC".indexOf(unit[i % unit.length]));
    const blank = NB.randomInt(unit.length, length - 1);
    const answerToken = sequence[blank];
    const pics = pictureChoices(set, answerToken);
    return {
      ...pics,
      prompt: "What goes in the empty box?",
      say: "Look at the pattern. What goes in the empty box?",
      sayAnswer: `the ${set[answerToken].name}`,
      hint: "Say the pattern out loud, and point to each one!",
      render(container) {
        const row = NB.el("div", "pattern-row");
        const perRow = isPortrait() ? (unit.length === 2 ? 4 : 6) : length;
        cellSize(row, perRow, Math.ceil(length / perRow) + 0.6);
        row.style.maxWidth = `calc(var(--cell) * ${perRow * 1.15})`;
        sequence.forEach((tokenIndex, i) => {
          const cell = NB.el("div", "pattern-cell");
          cell.dataset.unit = String(Math.floor(i / unit.length) % 2);
          if (i === blank) {
            cell.classList.add("is-blank");
            cell.textContent = "?";
          } else {
            cell.appendChild(tokenEl(set[tokenIndex]));
          }
          row.appendChild(cell);
        });
        container.appendChild(row);
      },
      reveal(container) {
        const cell = container.querySelector(".pattern-cell.is-blank");
        if (cell) {
          cell.textContent = "";
          cell.classList.replace("is-blank", "is-solved");
          cell.appendChild(tokenEl(set[answerToken]));
        }
        container.querySelector(".pattern-row")?.classList.add("show-units");
      },
      revealMs: 2000,
    };
  }

  function magicGridQuestion(index) {
    const shapes = NB.shuffle(SHAPES).slice(0, 3);
    const colors = NB.shuffle(Object.values(COLORS)).slice(0, 3);
    const items = shapes.map((shape, i) => ({ shape, color: colors[i] }));
    const missingRow = index < 4 ? 2 : NB.randomInt(0, 2);
    const outer = items[missingRow];
    const inner = items[(missingRow + 1) % 3];
    const other = items[(missingRow + 2) % 3];
    const options = [
      { type: "combo", outer, inner, name: `${outer.shape} with a ${inner.shape} inside` },
      { type: "combo", outer: inner, inner: outer, name: `${inner.shape} with a ${outer.shape} inside` },
      { type: "combo", outer, inner: other, name: `${outer.shape} with a ${other.shape} inside` },
    ];
    return {
      ...pictureChoices(options, 0),
      prompt: "Which picture goes in the ? box?",
      say:
        index < 2
          ? "Look at each row. The first picture and the second picture join together to make the third. Which picture is missing?"
          : "Look at each row. Which picture is missing?",
      sayAnswer: `the ${options[0].name}`,
      hint: "Look at the first two pictures in the row. Put the small one inside the big one!",
      render(container) {
        const grid = NB.el("div", "magic-grid");
        cellSize(grid, 3, 3, 110);
        for (let r = 0; r < 3; r += 1) {
          const big = items[r];
          const small = items[(r + 1) % 3];
          const tokens = [
            { type: "shape", ...big },
            { type: "shape", ...small },
            { type: "combo", outer: big, inner: small },
          ];
          tokens.forEach((token, c) => {
            const cell = NB.el("div", `grid-cell row-${r}`);
            if (c === 1) cell.classList.add("is-small");
            if (r === missingRow && c === 2) {
              cell.classList.add("is-blank");
              cell.textContent = "?";
            } else {
              cell.appendChild(tokenEl(token));
            }
            grid.appendChild(cell);
          });
        }
        container.appendChild(grid);
      },
      reveal(container) {
        const cell = container.querySelector(".grid-cell.is-blank");
        if (cell) {
          cell.textContent = "";
          cell.classList.replace("is-blank", "is-solved");
          cell.appendChild(tokenEl(options[0]));
        }
        container.querySelectorAll(`.grid-cell.row-${missingRow}`).forEach((c) => c.classList.add("is-glow"));
      },
      revealMs: 2000,
    };
  }

  function friendSudokuQuestion(index) {
    const symbols = NB.shuffle(friendIds()).slice(0, 3);
    const rowOrder = NB.shuffle([0, 1, 2]);
    const colOrder = NB.shuffle([0, 1, 2]);
    const grid = rowOrder.map((r) => colOrder.map((c) => (r + c) % 3));
    const qr = NB.randomInt(0, 2);
    const qc = NB.randomInt(0, 2);
    // Later puzzles hide a second square in the same row, so the column must be used too.
    const extraBlank = index >= 4 ? [qr, (qc + NB.randomInt(1, 2)) % 3] : null;
    const options = symbols.map((id) => ({ type: "friend", id, name: nameOf(id) }));
    const answer = grid[qr][qc];
    return {
      ...pictureChoices(options, answer),
      prompt: "Every row and every column has each friend once. Who is missing?",
      say: "Every row and every column has each friend just once. Who goes in the question box?",
      sayAnswer: nameOf(symbols[answer]),
      hint: extraBlank ? "Look down the column too!" : "Who is not in that row yet?",
      render(container) {
        const board = NB.el("div", "magic-grid sudoku");
        cellSize(board, 3, 3, 104);
        grid.forEach((row, r) =>
          row.forEach((symbol, c) => {
            const cell = NB.el("div", "grid-cell");
            if (r === qr && c === qc) {
              cell.classList.add("is-blank");
              cell.textContent = "?";
            } else if (extraBlank && r === extraBlank[0] && c === extraBlank[1]) {
              cell.classList.add("is-empty");
            } else {
              cell.appendChild(tokenEl(options[symbol]));
            }
            board.appendChild(cell);
          })
        );
        container.appendChild(board);
      },
      reveal(container) {
        const cell = container.querySelector(".grid-cell.is-blank");
        if (cell) {
          cell.textContent = "";
          cell.classList.replace("is-blank", "is-solved");
          cell.appendChild(tokenEl(options[answer]));
        }
      },
      revealMs: 1800,
    };
  }

  const DIRS = ["up", "right", "down", "left"];

  function turningQuestion(index) {
    const start = NB.randomInt(0, 3);
    const step = index >= 5 && Math.random() < 0.5 ? 3 : 1;
    const length = 5;
    const sequence = Array.from({ length }, (_, i) => (start + step * i) % 4);
    const blank = index < 5 ? length - 1 : NB.randomInt(2, length - 1);
    const answerDir = sequence[blank];
    const others = NB.shuffle([0, 1, 2, 3].filter((d) => d !== answerDir)).slice(0, 2);
    const options = [answerDir, ...others].map((dir) => ({ type: "arrow", dir, name: `the arrow pointing ${DIRS[dir]}` }));
    return {
      ...pictureChoices(options, 0),
      prompt: "The arrow turns each time. Which arrow is missing?",
      say: "The arrow turns a little bit each time. Which arrow goes in the empty box?",
      sayAnswer: `It points ${DIRS[answerDir]}`,
      hint: "Turn your hand like the arrow, one step at a time!",
      render(container) {
        const row = NB.el("div", "pattern-row");
        cellSize(row, length, 1.6);
        sequence.forEach((dir, i) => {
          const cell = NB.el("div", "pattern-cell");
          if (i === blank) {
            cell.classList.add("is-blank");
            cell.textContent = "?";
          } else {
            cell.appendChild(tokenEl({ type: "arrow", dir }));
          }
          row.appendChild(cell);
        });
        container.appendChild(row);
      },
      reveal(container) {
        const cell = container.querySelector(".pattern-cell.is-blank");
        if (cell) {
          cell.textContent = "";
          cell.classList.replace("is-blank", "is-solved");
          cell.appendChild(tokenEl(options[0]));
        }
      },
      revealMs: 1800,
    };
  }

  /* ================================================================== SHAPE SPOTTER */

  const SHAPE_WORD = { triangle: "triangles", circle: "circles", square: "squares", rectangle: "rectangles" };
  const PALETTE = Object.values(COLORS).concat(["#2B3A67", "#8B5A2B"]);

  function smallShape(kind, size, color) {
    const s = size / 2;
    const paint = `fill="${color}" stroke="rgba(0,0,0,0.25)" stroke-width="2"`;
    switch (kind) {
      case "circle":
        return `<circle r="${s * 0.92}" ${paint}/>`;
      case "square":
        return `<rect x="${-s * 0.82}" y="${-s * 0.82}" width="${s * 1.64}" height="${s * 1.64}" ${paint}/>`;
      case "rectangle":
        return `<rect x="${-s}" y="${-s * 0.55}" width="${s * 2}" height="${s * 1.1}" ${paint}/>`;
      case "star":
        return `<polygon points="${starPoints(0, 0, s, s * 0.45)}" ${paint}/>`;
      default:
        return `<path d="M 0 ${-s} L ${s * 0.95} ${s * 0.72} L ${-s * 0.95} ${s * 0.72} Z" ${paint}/>`;
    }
  }

  function findShapesQuestion(index) {
    const target = NB.pick(index < 5 ? ["triangle", "circle", "square"] : ["triangle", "circle", "square", "rectangle"]);
    const pool = ["triangle", "circle", "square"].concat(index >= 3 ? ["rectangle", "star"] : []).filter((k) => k !== target);
    const answer = NB.randomInt(2, index < 4 ? 4 : 6);
    const total = Math.min(12, answer + NB.randomInt(4, 6));
    const kinds = NB.shuffle([...Array(answer).fill(target), ...Array.from({ length: total - answer }, () => NB.pick(pool))]);
    const cells = NB.shuffle(Array.from({ length: 12 }, (_, i) => i)).slice(0, total);
    const items = kinds.map((kind, i) => {
      const size = NB.randomInt(index < 3 ? 48 : 38, 66);
      let rotate = 0;
      if (kind === "triangle" && index >= 2) rotate = NB.pick([0, 0, 180, 90, -90, 25, -25]);
      if (kind === "rectangle" && index >= 5) rotate = NB.pick([0, 90]);
      if (kind === "square" && index >= 7) rotate = NB.pick([0, 15, -15]);
      return {
        kind,
        cell: cells[i],
        size,
        rotate,
        color: NB.pick(PALETTE),
        jx: NB.randomInt(-9, 9),
        jy: NB.randomInt(-7, 7),
      };
    });
    let placed = [];
    return {
      answer,
      choices: numberChoices(answer, [answer + 1, answer - 1, total]),
      prompt: `How many ${SHAPE_WORD[target]}?`,
      say: `How many ${SHAPE_WORD[target]} can you find?`,
      sayAnswer: `${answer} ${SHAPE_WORD[target]}`,
      hint: `A ${target} can be big or small, any colour, and even upside down!`,
      render(container) {
        const { width, height } = kit.visualSize();
        const tall = height - 44 > width * 1.05;
        const gridCols = tall ? 3 : 4;
        const box = tall ? { w: 300, h: 376 } : { w: 400, h: 288 };
        placed = items.map((item) => ({
          ...item,
          x: (tall ? 54 : 56) + (item.cell % gridCols) * 96 + item.jx,
          y: (tall ? 53 : 54) + Math.floor(item.cell / gridCols) * 90 + item.jy,
        }));
        const wrap = NB.el("div", "shape-box");
        const legend = NB.el("div", "shape-legend");
        legend.appendChild(NB.el("span", "", "Find"));
        legend.appendChild(svg("-30 -30 60 60", "legend-svg", smallShape(target, 50, "#ffffff")));
        wrap.appendChild(legend);
        const canvas = NB.el("div", "shape-canvas");
        const body = placed
          .map(
            (s) =>
              `<g class="spot ${s.kind === target ? "is-target" : ""}" transform="translate(${s.x} ${s.y}) rotate(${s.rotate})">${smallShape(s.kind, s.size, s.color)}</g>`
          )
          .join("");
        canvas.appendChild(
          svg(
            `0 0 ${box.w} ${box.h}`,
            "shape-svg",
            `<rect x="3" y="3" width="${box.w - 6}" height="${box.h - 6}" rx="16" fill="#ffffff" stroke="#172033" stroke-width="4"/>${body}`
          )
        );
        wrap.appendChild(canvas);
        container.appendChild(wrap);
      },
      reveal(container) {
        const svgEl = container.querySelector(".shape-svg");
        if (!svgEl) return;
        svgEl.classList.add("is-revealing");
        const ordered = placed.filter((s) => s.kind === target).sort((a, b) => a.y - b.y || a.x - b.x);
        ordered.forEach((s, i) => {
          later(() => {
            const label = document.createElementNS(SVG_NS, "g");
            label.setAttribute("class", "spot-label");
            label.innerHTML = `<circle cx="${s.x}" cy="${s.y}" r="15" fill="#172033"/><text x="${s.x}" y="${s.y + 6}" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">${i + 1}</text>`;
            NB.lockSvg(label);
            svgEl.appendChild(label);
          }, i * 320);
        });
      },
      revealMs: 1400 + answer * 320,
    };
  }

  /* Figures in a 100×100 box: lines to draw + every shape to find (for the reveal). */
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const FIGURES = {
    split() {
      const A = [NB.randomInt(35, 65), 8];
      const B = [8, 92];
      const C = [92, 92];
      const D = [NB.randomInt(38, 62), 92];
      return { ask: "triangles", lines: [[A, B], [B, C], [C, A], [A, D]], found: [[A, B, D], [A, D, C], [A, B, C]] };
    },
    corner() {
      const A = [16, 8];
      const B = [16, 92];
      const C = [90, 92];
      const D = lerp(A, C, NB.randomInt(38, 58) / 100);
      return { ask: "triangles", lines: [[A, B], [B, C], [C, A], [B, D]], found: [[A, B, D], [B, D, C], [A, B, C]] };
    },
    topCut() {
      const A = [50, 8];
      const B = [8, 92];
      const C = [92, 92];
      const t = NB.randomInt(38, 55) / 100;
      const E = lerp(A, B, t);
      const F = lerp(A, C, t);
      return { ask: "triangles", lines: [[A, B], [B, C], [C, A], [E, F]], found: [[A, E, F], [A, B, C]] };
    },
    diagonal() {
      const P = [[14, 14], [86, 14], [86, 86], [14, 86]];
      const flip = Math.random() < 0.5;
      const lines = [[P[0], P[1]], [P[1], P[2]], [P[2], P[3]], [P[3], P[0]], flip ? [P[0], P[2]] : [P[1], P[3]]];
      const found = flip ? [[P[0], P[1], P[2]], [P[0], P[2], P[3]]] : [[P[0], P[1], P[3]], [P[1], P[2], P[3]]];
      return { ask: "triangles", lines, found };
    },
    twoSplits() {
      const A = [50, 8];
      const B = [8, 92];
      const C = [92, 92];
      const D = [NB.randomInt(30, 40), 92];
      const E = [NB.randomInt(60, 70), 92];
      return {
        ask: "triangles",
        lines: [[A, B], [B, C], [C, A], [A, D], [A, E]],
        found: [[A, B, D], [A, D, E], [A, E, C], [A, B, E], [A, D, C], [A, B, C]],
      };
    },
    window4() {
      const g = (x, y) => [14 + x * 36, 14 + y * 36];
      const lines = [
        [g(0, 0), g(2, 0)], [g(0, 1), g(2, 1)], [g(0, 2), g(2, 2)],
        [g(0, 0), g(0, 2)], [g(1, 0), g(1, 2)], [g(2, 0), g(2, 2)],
      ];
      const sq = (x, y, s) => [g(x, y), g(x + s, y), g(x + s, y + s), g(x, y + s)];
      return { ask: "squares", lines, found: [sq(0, 0, 1), sq(1, 0, 1), sq(0, 1, 1), sq(1, 1, 1), sq(0, 0, 2)] };
    },
  };
  const FIGURE_ORDER = ["split", "topCut", "diagonal", "corner", "split", "window4", "topCut", "corner", "twoSplits", "window4"];
  const FLASH_COLORS = ["#FF4D4D", "#3D9BFF", "#FFB400", "#4CC86A", "#A974FF", "#FF7EB6"];

  function hiddenShapesQuestion(index) {
    const figure = FIGURES[FIGURE_ORDER[index % FIGURE_ORDER.length]]();
    const answer = figure.found.length;
    const lineMarkup = figure.lines
      .map(([p, q]) => `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`)
      .join("");
    return {
      answer,
      choices: numberChoices(answer, [answer - 1, answer + 1]),
      prompt: `How many ${figure.ask} can you find?`,
      say: `How many ${figure.ask} can you find? Look for big ones and small ones!`,
      sayAnswer: `${answer} ${figure.ask}`,
      hint: `Don't forget the big ${figure.ask === "triangles" ? "triangle" : "square"} around the outside!`,
      render(container) {
        const wrap = NB.el("div", "figure-box");
        wrap.appendChild(svg("-6 -6 112 112", "figure-svg", `<g class="figure-lines">${lineMarkup}</g><g class="figure-flash"></g>`));
        container.appendChild(wrap);
      },
      reveal(container) {
        const layer = container.querySelector(".figure-flash");
        if (!layer) return;
        const counter = NB.el("div", "answer-pop", "0");
        counter.style.setProperty("--c", "#8A4FD8");
        container.appendChild(counter);
        figure.found.forEach((points, i) => {
          later(() => {
            const poly = document.createElementNS(SVG_NS, "polygon");
            poly.setAttribute("points", points.map((p) => p.join(",")).join(" "));
            poly.setAttribute("fill", FLASH_COLORS[i % FLASH_COLORS.length]);
            poly.setAttribute("class", "flash-shape");
            NB.lockSvg(poly);
            layer.appendChild(poly);
            counter.textContent = String(i + 1);
            NB.sfx.tap();
            later(() => poly.classList.add("is-done"), 620);
          }, 300 + i * 750);
        });
      },
      revealMs: 1100 + answer * 750,
    };
  }

  const TREASURES = [
    { type: "emoji", e: "💎", name: "the diamond" },
    { type: "emoji", e: "👑", name: "the crown" },
    { type: "emoji", e: "🎁", name: "the present" },
    { type: "emoji", e: "🍰", name: "the cake" },
    { type: "emoji", e: "🧸", name: "the teddy" },
    { type: "emoji", e: "🏆", name: "the cup" },
    { type: "emoji", e: "🍦", name: "the ice cream" },
  ];

  function smoothPath(points) {
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  function mazeQuestion(index) {
    const friends = NB.shuffle(friendIds()).slice(0, 3);
    const treasures = NB.shuffle(TREASURES).slice(0, 3);
    let ends;
    do {
      ends = NB.shuffle([0, 1, 2]);
    } while (ends.every((e, i) => e === i));
    const xs = [55, 150, 245];
    const paths = friends.map((_, i) => {
      const middle = [118, 168, 218].map((y) => [NB.randomInt(30, 270), y]);
      return smoothPath([[xs[i], 72], [xs[i], 86], ...middle, [xs[ends[i]], 262], [xs[ends[i]], 274]]);
    });
    const who = NB.randomInt(0, 2);
    const answer = ends[who];
    const colorful = index < 3;
    const lineColors = ["#FF8A3D", "#3D9BFF", "#A974FF"];
    return {
      ...pictureChoices(treasures, answer),
      prompt: `Which treasure does ${nameOf(friends[who])} find?`,
      say: `Follow ${nameOf(friends[who])}'s line with your finger. Which treasure does ${nameOf(friends[who])} find?`,
      sayAnswer: treasures[answer].name,
      hint: "Put your finger at the start and follow the line slowly!",
      render(container) {
        const wrap = NB.el("div", "maze-box");
        const lines = paths
          .map((d, i) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${colorful ? lineColors[i] : "#5B6475"}" stroke-width="5" stroke-linecap="round"/>`)
          .join("");
        const tops = friends.map((id, i) => friendInSvg(id, xs[i] - 34, 2, 68)).join("");
        const bottoms = treasures
          .map((t, i) => `<circle cx="${xs[i]}" cy="300" r="26" fill="#ffffff" stroke="#d5deea" stroke-width="3"/><text x="${xs[i]}" y="312" text-anchor="middle" font-size="34">${t.e}</text>`)
          .join("");
        const ring = `<circle class="maze-ring" cx="${xs[who]}" cy="38" r="37" fill="#FFF3B0" stroke="#FFB400" stroke-width="4"/>`;
        wrap.appendChild(svg("-6 -6 312 344", "maze-svg", `${lines}<g class="maze-trace"></g>${ring}${tops}${bottoms}`));
        container.appendChild(wrap);
      },
      reveal(container) {
        const layer = container.querySelector(".maze-trace");
        if (!layer) return;
        const trace = document.createElementNS(SVG_NS, "path");
        trace.setAttribute("d", paths[who]);
        trace.setAttribute("fill", "none");
        trace.setAttribute("stroke", FRIEND_COLOR[friends[who]] || "#FF4D4D");
        trace.setAttribute("stroke-width", "8");
        trace.setAttribute("stroke-linecap", "round");
        trace.setAttribute("pathLength", "1");
        trace.setAttribute("class", "trace-line");
        NB.lockSvg(trace);
        layer.appendChild(trace);
      },
      revealMs: 2600,
    };
  }

  /* ================================================================== WEIGH & MEASURE */

  const OBJECTS = [
    { e: "🍃", name: "the leaf", w: 1 },
    { e: "🎈", name: "the balloon", w: 1 },
    { e: "🍓", name: "the strawberry", w: 2 },
    { e: "🍎", name: "the apple", w: 3 },
    { e: "🧸", name: "the teddy bear", w: 4 },
    { e: "⚽", name: "the ball", w: 4 },
    { e: "📚", name: "the books", w: 6 },
    { e: "🍉", name: "the watermelon", w: 8 },
    { e: "🎃", name: "the pumpkin", w: 8 },
  ];

  /** One seesaw. heavy: "left" | "right". Each side: { friend } or { e }. */
  function seesawMarkup(left, right, heavy, offsetY = 0) {
    const angle = heavy === "right" ? 13 : -13;
    const side = (thing, x) =>
      thing.friend
        ? friendInSvg(thing.friend, x - 40, 70, 80)
        : `<text x="${x}" y="142" text-anchor="middle" font-size="62">${thing.e}</text>`;
    return `<g transform="translate(0 ${offsetY})">
      <path d="M 150 158 L 128 196 L 172 196 Z" fill="#E2363C" stroke="#7a1b1f" stroke-width="3" stroke-linejoin="round"/>
      <g transform="rotate(${angle} 150 158)">
        <rect x="26" y="150" width="248" height="11" rx="5.5" fill="#F0A93B" stroke="#9a5a12" stroke-width="2.5"/>
        ${side(left, 62)}
        ${side(right, 238)}
      </g>
    </g>`;
  }

  function seesawQuestion(index) {
    const ask = Math.floor(index / 2) % 2 === 0 ? "lighter" : "heavier";
    if (index >= 8) {
      // Two seesaws: put three friends in order.
      const [a, b, c] = NB.shuffle(friendIds()).slice(0, 3); // a < b < c in weight
      const want = ask === "heavier" ? "heaviest" : "lightest";
      const answerId = want === "heaviest" ? c : a;
      const options = [a, b, c].map((id) => ({ type: "friend", id, name: nameOf(id) }));
      const flip1 = Math.random() < 0.5;
      const flip2 = Math.random() < 0.5;
      return {
        ...pictureChoices(options, [a, b, c].indexOf(answerId)),
        prompt: `Who is the ${want}?`,
        say: `Look at both seesaws. Who is the ${want}?`,
        sayAnswer: nameOf(answerId),
        hint: "The heavy side goes down. Who goes down every time?",
        render(container) {
          const wrap = NB.el("div", "seesaw-box two");
          const s1 = flip1 ? seesawMarkup({ friend: b }, { friend: a }, "left") : seesawMarkup({ friend: a }, { friend: b }, "right");
          const s2 = flip2 ? seesawMarkup({ friend: c }, { friend: b }, "left", 205) : seesawMarkup({ friend: b }, { friend: c }, "right", 205);
          wrap.appendChild(svg("0 36 300 374", "seesaw-svg", s1 + s2));
          container.appendChild(wrap);
        },
        revealMs: 1600,
      };
    }
    const useFriends = index % 2 === 0;
    let left;
    let right;
    let heavy;
    if (useFriends) {
      const [p, q] = twoFriends();
      left = { friend: p, type: "friend", id: p, name: nameOf(p) };
      right = { friend: q, type: "friend", id: q, name: nameOf(q) };
      heavy = Math.random() < 0.5 ? "left" : "right";
    } else {
      let p;
      let q;
      do {
        [p, q] = NB.shuffle(OBJECTS).slice(0, 2);
      } while (Math.abs(p.w - q.w) < 2);
      left = { type: "emoji", e: p.e, name: p.name };
      right = { type: "emoji", e: q.e, name: q.name };
      heavy = p.w > q.w ? "left" : "right";
    }
    const heavyThing = heavy === "left" ? left : right;
    const lightThing = heavy === "left" ? right : left;
    const answerThing = ask === "heavier" ? heavyThing : lightThing;
    const options = [left, right];
    return {
      ...pictureChoices(options, options.indexOf(answerThing)),
      prompt: `${useFriends ? "Who" : "Which"} is ${ask}?`,
      say: `Look at the seesaw. ${useFriends ? "Who" : "Which one"} is ${ask}?`,
      sayAnswer: answerThing.name,
      hint: "The heavy side goes down. The light side goes up!",
      render(container) {
        const wrap = NB.el("div", "seesaw-box");
        wrap.appendChild(svg("0 36 300 170", "seesaw-svg", seesawMarkup(left, right, heavy)));
        container.appendChild(wrap);
      },
      reveal(container) {
        const tag = NB.el("div", `seesaw-tag ${ask === "heavier" ? "down" : "up"} ${answerThing === left ? "left" : "right"}`, ask === "heavier" ? "Heavy ⬇" : "Light ⬆");
        container.querySelector(".seesaw-box")?.appendChild(tag);
      },
      revealMs: 1700,
    };
  }

  const MEASURED = [
    { name: "worm", draw: (x0, x1) => `<rect x="${x0}" y="56" width="${x1 - x0}" height="28" rx="14" fill="#7DDB6A" stroke="#3c8f2e" stroke-width="3"/><circle cx="${x1 - 14}" cy="66" r="3.5" fill="#172033"/><circle cx="${x1 - 24}" cy="66" r="3.5" fill="#172033"/><path d="M ${x1 - 26} 74 Q ${x1 - 19} 79 ${x1 - 12} 74" fill="none" stroke="#172033" stroke-width="2.4" stroke-linecap="round"/>` },
    { name: "pencil", draw: (x0, x1) => `<rect x="${x0}" y="56" width="16" height="28" rx="4" fill="#FF8FAE" stroke="#b04a6a" stroke-width="3"/><rect x="${x0 + 14}" y="56" width="${x1 - x0 - 44}" height="28" fill="#FFD23F" stroke="#a88400" stroke-width="3"/><path d="M ${x1 - 30} 56 L ${x1} 70 L ${x1 - 30} 84 Z" fill="#F5D7B0" stroke="#a88400" stroke-width="3" stroke-linejoin="round"/><path d="M ${x1 - 9} 66 L ${x1} 70 L ${x1 - 9} 74 Z" fill="#172033"/>` },
    { name: "ribbon", draw: (x0, x1) => `<rect x="${x0}" y="58" width="${x1 - x0}" height="24" rx="6" fill="#A974FF" stroke="#6a3fc0" stroke-width="3"/><path d="M ${x0 + 6} 70 L ${x1 - 6} 70" stroke="rgba(255,255,255,0.5)" stroke-width="3" stroke-dasharray="6 6"/>` },
  ];

  const UNITS = [
    { one: "leaf", many: "leaves", draw: (x, u) => `<path d="M ${x + 2} 122 Q ${x + u / 2} ${104} ${x + u - 2} 122 Q ${x + u / 2} ${140} ${x + 2} 122 Z" fill="#4CC86A" stroke="#2e7d3f" stroke-width="2"/><path d="M ${x + 4} 122 L ${x + u - 6} 122" stroke="#2e7d3f" stroke-width="1.5"/>` },
    { one: "cube", many: "cubes", draw: (x, u) => `<rect x="${x + 1}" y="${122 - u / 2 + 1}" width="${u - 2}" height="${u - 2}" rx="3" fill="#FF9433" stroke="#a6520f" stroke-width="2"/><rect x="${x + 5}" y="${122 - u / 2 + 4}" width="${u - 10}" height="4" rx="2" fill="rgba(255,255,255,0.5)"/>` },
    { one: "paper clip", many: "paper clips", draw: (x, u) => `<rect x="${x + 2}" y="114" width="${u - 4}" height="16" rx="8" fill="none" stroke="#5B6475" stroke-width="3"/><rect x="${x + 7}" y="118" width="${u - 12}" height="8" rx="4" fill="none" stroke="#5B6475" stroke-width="2.4"/>` },
  ];

  function measureQuestion(index) {
    const length = NB.randomInt(index < 4 ? 3 : 4, index < 4 ? 6 : 8);
    const extra = index >= 4 ? NB.randomInt(1, 2) : 0;
    const shown = length + extra;
    const u = 36;
    const x0 = 24;
    const x1 = x0 + length * u;
    const thing = NB.pick(MEASURED);
    const unit = NB.pick(UNITS);
    const width = x0 * 2 + shown * u;
    return {
      answer: length,
      choices: numberChoices(length, extra ? [shown, length + 1, length - 1] : [length + 1, length - 1]),
      prompt: `How many ${unit.many} long is the ${thing.name}?`,
      say: `How many ${unit.many} long is the ${thing.name}?`,
      sayAnswer: `${length} ${unit.many} long`,
      hint: `Only count the ${unit.many} from the start line to the end line!`,
      render(container) {
        const wrap = NB.el("div", "measure-box");
        let units = "";
        for (let i = 0; i < shown; i += 1) units += `<g class="unit ${i < length ? "in" : "out"}">${unit.draw(x0 + i * u, u)}</g>`;
        const guides = `<line x1="${x0}" y1="40" x2="${x0}" y2="170" class="guide"/><line x1="${x1}" y1="40" x2="${x1}" y2="170" class="guide"/>
          <path d="M ${x0 + 3} 160 L ${x1 - 3} 160 M ${x0 + 12} 153 L ${x0 + 3} 160 L ${x0 + 12} 167 M ${x1 - 12} 153 L ${x1 - 3} 160 L ${x1 - 12} 167" fill="none" stroke="#172033" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        wrap.appendChild(svg(`0 30 ${width} 150`, "measure-svg", `${guides}${thing.draw(x0, x1)}${units}<g class="unit-labels"></g>`));
        container.appendChild(wrap);
      },
      reveal(container) {
        const layer = container.querySelector(".unit-labels");
        if (!layer) return;
        container.querySelector(".measure-svg")?.classList.add("is-revealing");
        for (let i = 0; i < length; i += 1) {
          later(() => {
            const label = document.createElementNS(SVG_NS, "g");
            label.innerHTML = `<circle cx="${x0 + i * u + u / 2}" cy="100" r="11" fill="#172033"/><text x="${x0 + i * u + u / 2}" y="105" text-anchor="middle" font-size="14" font-weight="800" fill="#ffffff">${i + 1}</text>`;
            NB.lockSvg(label);
            layer.appendChild(label);
          }, i * 260);
        }
      },
      revealMs: 1300 + length * 260,
    };
  }

  const ANIMALS = [
    { e: "🦁", name: "lion" },
    { e: "🐘", name: "elephant" },
    { e: "🐵", name: "monkey" },
    { e: "🐼", name: "panda" },
    { e: "🐯", name: "tiger" },
    { e: "🐸", name: "frog" },
    { e: "🐰", name: "rabbit" },
    { e: "🐻", name: "bear" },
    { e: "🦊", name: "fox" },
    { e: "🐔", name: "chicken" },
  ];

  function positionQuestion(index) {
    const vertical = index % 2 === 0;
    const n = index < 4 ? 3 : 4;
    const animals = NB.shuffle(ANIMALS).slice(0, n);
    let ask;
    let answer;
    let ref = [];
    if (vertical) {
      const type = NB.pick(index < 4 ? ["above", "below"] : ["above", "below", "top", "bottom"]);
      if (type === "above") {
        ref = [1];
        answer = 0;
      } else if (type === "below") {
        ref = [n - 2];
        answer = n - 1;
      } else {
        answer = type === "top" ? 0 : n - 1;
      }
      const r = animals[ref[0]];
      ask =
        type === "above" || type === "below"
          ? { text: `Who is ${type} the ${r.e}?`, speech: `Who is just ${type} the ${r.name}?` }
          : { text: `Who is at the ${type}?`, speech: `Who is at the ${type} of the tower?` };
    } else {
      const type = NB.pick(["between", "left", "right"]);
      if (type === "between") {
        answer = NB.randomInt(1, n - 2);
        ref = [answer - 1, answer + 1];
        ask = {
          text: `Who is between the ${animals[ref[0]].e} and the ${animals[ref[1]].e}?`,
          speech: `Who is between the ${animals[ref[0]].name} and the ${animals[ref[1]].name}?`,
        };
      } else if (type === "left") {
        ref = [1];
        answer = 0;
        ask = { text: `Who is next to the ${animals[1].e}, on the left?`, speech: `Who is next to the ${animals[1].name}, on the left side?` };
      } else {
        ref = [n - 2];
        answer = n - 1;
        ask = { text: `Who is next to the ${animals[n - 2].e}, on the right?`, speech: `Who is next to the ${animals[n - 2].name}, on the right side?` };
      }
    }
    const pool = NB.shuffle(animals.map((_, i) => i).filter((i) => i !== answer));
    const optionIndexes = NB.shuffle([answer, ...pool.slice(0, 2)]);
    const options = optionIndexes.map((i) => ({ type: "emoji", e: animals[i].e, name: `the ${animals[i].name}` }));
    return {
      ...pictureChoices(options, optionIndexes.indexOf(answer)),
      prompt: ask.text,
      say: ask.speech,
      sayAnswer: `the ${animals[answer].name}`,
      hint: vertical ? "Point to the animal, then look up or down!" : "Your writing hand is usually your right hand!",
      render(container) {
        const wrap = NB.el("div", `position-box ${vertical ? "stack" : "row"}`);
        cellSize(wrap, vertical ? 1.6 : n + 0.4, vertical ? n + 0.6 : 2.2, 100);
        const line = NB.el("div", "position-line");
        animals.forEach((animal, i) => {
          const cell = NB.el("div", "position-cell", animal.e);
          if (ref.includes(i)) cell.classList.add("is-ref");
          if (i === answer) cell.classList.add("is-answer");
          line.appendChild(cell);
        });
        wrap.appendChild(line);
        if (!vertical) wrap.appendChild(NB.el("div", "lr-guide", "⬅ left · right ➡"));
        container.appendChild(wrap);
      },
      reveal(container) {
        container.querySelector(".position-box")?.classList.add("is-revealed");
      },
      revealMs: 1700,
    };
  }

  /* ================================================================== register */

  NB.addQuizGame("story", {
    title: "Story Sums",
    hideHelper: true,
    makeQuestion(level, index) {
      if (level === 1) return index % 2 === 0 ? joinQuestion(index) : awayQuestion(index);
      if (level === 2) return compareQuestion(index);
      return index % 2 === 0 ? groupsQuestion(index) : hiddenQuestion(index);
    },
  });

  NB.addQuizGame("pattern", {
    title: "Pattern Detective",
    makeQuestion(level, index) {
      if (level === 1) return repeatQuestion(index);
      if (level === 2) return magicGridQuestion(index);
      return index % 2 === 0 ? friendSudokuQuestion(index) : turningQuestion(index);
    },
  });

  NB.addQuizGame("shapes", {
    title: "Shape Spotter",
    makeQuestion(level, index) {
      if (level === 1) return findShapesQuestion(index);
      if (level === 2) return hiddenShapesQuestion(index);
      return mazeQuestion(index);
    },
  });

  NB.addQuizGame("measure", {
    title: "Weigh & Measure",
    makeQuestion(level, index) {
      if (level === 1) return seesawQuestion(index);
      if (level === 2) return measureQuestion(index);
      return positionQuestion(index);
    },
  });
})();
