/*
 * Cube friends for Friend Town 3D (town.js): who they are and what they look like.
 * Every friend is a list of coloured boxes [x, y, z, width, height, depth, colour] in tenths of a tile:
 * x/z are the centre (0 = middle of the tile), y is the bottom, +z is the front.
 */
(() => {
  "use strict";

  const NB = window.NB;

  const INK = "#1d2433";
  const WHITE = "#ffffff";
  const CREAM = "#fff0d2";
  const PINK = "#ff8fc3";
  const ORANGE = "#ff9f43";
  const YELLOW = "#ffd23f";

  const box = (x, y, z, w, h, d, color) => [x, y, z, w, h, d, color];
  /** The same box on the left and the right. */
  const pair = (x, y, z, w, h, d, color) => [box(-x, y, z, w, h, d, color), box(x, y, z, w, h, d, color)];
  const eyes = (y, z, spread = 1.1) => [...pair(spread, y, z, 1.6, 1.6, 0.4, WHITE), ...pair(spread, y + 0.1, z + 0.25, 0.8, 1, 0.3, INK)];

  const EARS = {
    floppy: (c) => pair(2.7, 4.6, 0.8, 1.1, 3.2, 1.8, c),
    perky: (c) => pair(1.6, 7.6, 0.8, 1.4, 1.8, 1.2, c),
    round: (c) => pair(2.1, 7, 0.6, 1.9, 1.9, 1.1, c),
    long: (c) => [...pair(1.2, 7.6, 0.6, 1.3, 4, 1, c), ...pair(1.2, 8, 1.15, 0.6, 2.8, 0.2, PINK)],
    none: () => [],
  };

  /** A sitting-up animal on four little legs. */
  function animal({ fur, ear = fur, feet = ear, muzzle = CREAM, nose = INK, ears = "round", extra = [] }) {
    return [
      ...pair(1.3, 0, 1.2, 1.2, 1.4, 1.2, feet),
      ...pair(1.3, 0, -1.6, 1.2, 1.4, 1.2, feet),
      box(0, 1.4, -0.4, 4, 2.6, 4, fur),
      box(0, 3.6, 0.8, 4.6, 4, 3.6, fur),
      box(0, 3.8, 2.8, 2.6, 1.6, 0.8, muzzle),
      box(0, 4.8, 3.3, 1, 0.7, 0.3, nose),
      ...eyes(5.7, 2.7),
      ...EARS[ears](ear),
      box(0, 3, -2.8, 0.9, 2, 0.9, ear),
      ...extra,
    ];
  }

  /** A round bird on two feet. */
  function bird({ body, wing, belly = CREAM, beak = ORANGE, extra = [] }) {
    return [
      ...pair(1.1, 0, 0.6, 1.2, 0.6, 1.8, ORANGE),
      box(0, 0.6, 0, 4.8, 4.4, 4.4, body),
      box(0, 0.9, 2.2, 3.4, 3.4, 0.4, belly),
      box(0, 5, 0.2, 4, 3.4, 3.8, body),
      ...eyes(6.4, 2.1, 1),
      box(0, 5.5, 2.6, 1.5, 0.9, 1.3, beak),
      ...pair(2.8, 1.4, -0.1, 0.9, 3, 2.8, wing),
      ...extra,
    ];
  }

  const scarf = (c) => box(0, 3.3, 1, 4.8, 0.7, 3.8, c);
  const helper = (id, ears, extra = []) => {
    const f = NB.FRIENDS[id];
    return animal({ fur: f.fur, ear: f.ear, muzzle: f.muzzle, ears, extra: [scarf(f.scarf), ...extra] });
  };

  /* id, emoji, one, many. The first eight are there from the start; the rest move in one by one. */
  const LIST = [
    { id: "biscuit", helper: true, boxes: () => helper("biscuit", "floppy") },
    { id: "pepper", helper: true, boxes: () => helper("pepper", "perky") },
    { id: "mochi", helper: true, boxes: () => helper("mochi", "floppy", [...pair(0.9, 7.5, 1, 1.4, 1.2, 0.8, PINK), box(0, 7.7, 1.1, 0.7, 0.8, 0.9, "#ff5fae")]) },
    {
      id: "pip",
      helper: true,
      boxes: () => animal({ fur: "#ffb8cb", ear: "#ff94b2", muzzle: "#ff94b2", nose: "#b8476a", ears: "perky", extra: [scarf("#4fc3a1")] }),
    },
    { id: "bunny", e: "🐰", one: "bunny", many: "bunnies", boxes: () => animal({ fur: "#ffffff", ear: "#f3eef8", feet: "#e8e0f0", muzzle: "#ffe3ee", nose: PINK, ears: "long" }) },
    { id: "chick", e: "🐥", one: "chick", many: "chicks", boxes: () => bird({ body: YELLOW, wing: "#ffb700", belly: "#ffe98a", extra: [box(0, 8.4, 0.2, 0.8, 1, 0.8, ORANGE)] }) },
    {
      id: "cat",
      e: "🐱",
      one: "kitten",
      many: "kittens",
      boxes: () => animal({ fur: "#ff9f43", ear: "#e07b1f", ears: "perky", nose: PINK, extra: [...pair(1.4, 7.55, 1.4, 0.5, 0.2, 2, "#c96512"), box(0, 7.55, 1.4, 0.5, 0.2, 2, "#c96512"), box(0, 4.8, -2.9, 0.8, 2.4, 0.8, "#e07b1f")] }),
    },
    {
      id: "frog",
      e: "🐸",
      one: "frog",
      many: "frogs",
      boxes: () => [
        ...pair(2.2, 0, 0.8, 1.8, 0.8, 2.6, "#2e9148"),
        ...pair(2.3, 0.4, -1.2, 1.6, 2, 2.4, "#2e9148"),
        box(0, 0.6, -0.2, 4.6, 3.4, 4.4, "#4fc264"),
        box(0, 0.8, 2.1, 3.4, 2, 0.4, "#c9f3a0"),
        box(0, 3.4, 0.5, 5.2, 2.6, 3.8, "#4fc264"),
        box(0, 3.9, 2.45, 3.6, 0.5, 0.2, "#1e6b34"),
        ...pair(1.6, 5.8, 0.9, 1.9, 1.9, 1.9, "#4fc264"),
        ...pair(1.6, 6.1, 1.9, 1.3, 1.3, 0.3, WHITE),
        ...pair(1.6, 6.3, 2.05, 0.7, 0.8, 0.3, INK),
      ],
    },
    { id: "fox", e: "🦊", one: "fox", many: "foxes", boxes: () => animal({ fur: "#f2703a", ear: "#c94f1f", feet: "#3b2a2a", muzzle: WHITE, ears: "perky", extra: [box(0, 2.4, -3.6, 1.8, 1.8, 2.2, "#f2703a"), box(0, 2.6, -4.8, 1.4, 1.4, 0.8, WHITE)] }) },
    { id: "panda", e: "🐼", one: "panda", many: "pandas", boxes: () => animal({ fur: WHITE, ear: "#2b3040", feet: "#2b3040", muzzle: "#eef1f6", ears: "round", extra: [...pair(1.3, 5.3, 2.45, 2.2, 2.3, 0.4, "#2b3040"), box(0, 1.9, -0.4, 4.3, 1.4, 4.2, "#2b3040")] }) },
    { id: "penguin", e: "🐧", one: "penguin", many: "penguins", boxes: () => bird({ body: "#33405e", wing: "#232c44", belly: WHITE, extra: [box(0, 5.2, 2, 3.2, 1.3, 0.3, WHITE)] }) },
    { id: "cow", e: "🐮", one: "cow", many: "cows", boxes: () => animal({ fur: WHITE, ear: INK, feet: "#8b7768", muzzle: PINK, nose: "#c2487f", ears: "none", extra: [...pair(2.8, 6.2, 0.6, 1.4, 1, 1, INK), ...pair(1.4, 7.6, 0.6, 0.8, 1.4, 0.8, "#d9a86c"), box(1.95, 2, -0.8, 0.3, 1.6, 2, INK), box(-1.95, 1.8, 0.2, 0.3, 1.8, 1.6, INK), box(-1.4, 7.5, 0.4, 1.6, 0.25, 1.8, INK)] }) },
    { id: "monkey", e: "🐵", one: "monkey", many: "monkeys", boxes: () => animal({ fur: "#9a6436", ear: "#d9a86c", feet: "#6b4224", muzzle: "#efc896", ears: "none", extra: [...pair(2.8, 5, 0.8, 1.3, 1.9, 1, "#d9a86c"), box(0, 5.4, 2.55, 3.8, 2, 0.3, "#efc896"), box(0.9, 4.6, -2.9, 2.4, 0.8, 0.8, "#6b4224")] }) },
    { id: "owl", e: "🦉", one: "owl", many: "owls", boxes: () => bird({ body: "#9a6436", wing: "#6b4224", belly: "#d9a86c", extra: [...pair(1, 5.9, 1.95, 2, 2.3, 0.4, CREAM), ...pair(1.5, 8.2, 0.2, 1, 1.3, 1.2, "#6b4224")] }) },
    { id: "lion", e: "🦁", one: "lion", many: "lions", boxes: () => animal({ fur: "#f7bd4a", ear: "#b4622a", feet: "#e3a332", ears: "none", extra: [box(0, 2.8, 0.2, 6.6, 6, 2, "#b4622a"), ...pair(1.8, 8.4, 0.6, 1.3, 1.2, 1, "#f7bd4a")] }) },
    { id: "turtle", e: "🐢", one: "turtle", many: "turtles", boxes: () => [...pair(2.2, 0, 1.6, 1.4, 1.2, 1.6, "#7ccf6b"), ...pair(2.2, 0, -1.8, 1.4, 1.2, 1.6, "#7ccf6b"), box(0, 1, -0.4, 5.6, 1.2, 5.6, "#d9a86c"), box(0, 2.2, -0.4, 5, 1.8, 5, "#2e9148"), box(0, 4, -0.4, 3.2, 1, 3.2, "#4fc264"), box(0, 2, 3.4, 3, 3.4, 2.4, "#7ccf6b"), ...eyes(3.6, 4.6, 0.8), box(0, 2.6, 4.7, 1.4, 0.3, 0.2, "#2e6b34")] },
    { id: "elephant", e: "🐘", one: "elephant", many: "elephants", boxes: () => animal({ fur: "#aab9cf", ear: "#8b9bb4", muzzle: "#aab9cf", nose: "#aab9cf", ears: "none", extra: [...pair(3.4, 3.8, 0.6, 2.4, 3.6, 0.8, "#8b9bb4"), ...pair(3.4, 4.3, 1.05, 1.5, 2.4, 0.2, PINK), box(0, 1.6, 3.6, 1.3, 3.6, 1.2, "#aab9cf"), box(0, 1.2, 4.2, 1.3, 1, 1.8, "#8b9bb4")] }) },
    { id: "butterfly", e: "🦋", one: "butterfly", many: "butterflies", flies: true, boxes: () => [box(0, 2, 0, 1.4, 5.4, 1.4, "#4a3b78"), box(0, 7.2, 0.2, 2.6, 2.4, 2.4, "#5d4a94"), ...eyes(7.9, 1.4, 0.7), ...pair(0.8, 9.6, 0.2, 0.3, 1.6, 0.3, INK), ...pair(1, 11, 0.2, 0.8, 0.8, 0.8, YELLOW), ...pair(2.7, 4.6, -0.2, 4, 4, 0.8, "#4aa8f0"), ...pair(2.3, 1.4, -0.2, 3, 3, 0.8, "#9b7bf0"), ...pair(2.9, 5.8, 0.3, 1.6, 1.6, 0.3, WHITE)] },
    { id: "dino", e: "🦖", one: "dinosaur", many: "dinosaurs", boxes: () => [...pair(1.4, 0, 0, 1.7, 2, 2.2, "#3f9e6b"), box(0, 1.8, -0.4, 4, 3.6, 4, "#57c98a"), box(0, 2, 1.7, 2.6, 2.8, 0.3, CREAM), box(0, 1.6, -3.2, 2, 1.6, 2.4, "#57c98a"), box(0, 5.2, 0.8, 4.2, 3.8, 4.2, "#57c98a"), box(0, 5.4, 3, 3.4, 1.8, 1, "#7be0a8"), ...eyes(7.1, 2.8), ...pair(2.3, 3.4, 1.4, 0.8, 0.8, 1.6, "#3f9e6b"), ...[8.9, 6.4, 4].map((y, i) => box(0, y, [0, -1.6, -2.8][i], 0.8, 1.3, 1.4, ORANGE))] },
    { id: "unicorn", e: "🦄", one: "unicorn", many: "unicorns", boxes: () => animal({ fur: WHITE, ear: "#e6dbff", feet: "#c9a6ff", muzzle: "#ffd9ea", nose: "#e58cb4", ears: "perky", extra: [box(0, 7.6, 1.6, 0.9, 1.4, 0.9, YELLOW), box(0, 9, 1.6, 0.5, 1.2, 0.5, "#ffb700"), box(0, 5.4, -1.2, 1.3, 2.8, 0.8, PINK), box(0, 3.4, -1.9, 1.3, 2.4, 1, "#9b7bf0"), box(0, 2.6, -3, 1.1, 2.6, 1.1, "#4aa8f0")] }) },
  ];

  const PROPS = {
    cake: [
      box(0, 0, 0, 13, 0.8, 13, "#eaf4ff"),
      box(0, 0.8, 0, 10, 3.4, 10, "#ffb3d1"),
      box(0, 3.6, 0, 10.4, 1, 10.4, WHITE),
      box(0, 4.6, 0, 6.6, 3, 6.6, "#ffe38a"),
      box(0, 7, 0, 7, 0.9, 7, WHITE),
      ...[-2, 0, 2].flatMap((x, i) => [box(x, 7.9, 0, 0.7, 2.4, 0.7, ["#4aa8f0", "#f2545b", "#4fc264"][i]), box(x, 10.3, 0, 0.6, 0.9, 0.6, YELLOW)]),
    ],
    house: [
      box(0, 0, 0, 15, 9, 9, "#ffe9c4"),
      box(0, 0, 4.6, 3.8, 6, 0.4, "#9a6436"),
      box(1.1, 2.8, 4.9, 0.6, 0.6, 0.4, YELLOW),
      ...pair(5, 3.6, 4.6, 2.8, 2.8, 0.3, "#8fd3ff"),
      ...pair(5, 4.8, 4.8, 2.8, 0.4, 0.3, WHITE),
      ...[0, 1, 2, 3].map((i) => box(0, 9 + i * 1.5, 0, 17.6 - i * 1, 1.5, 11 - i * 3, i % 2 ? "#d8454d" : "#f2545b")),
      box(4.6, 11, -1, 1.8, 4.4, 1.8, "#c23a41"),
    ],
  };

  const START = LIST.filter((pal) => pal.helper).length + 4;
  const byId = Object.fromEntries(LIST.map((pal) => [pal.id, pal]));

  /** One geometry with a colour on every corner, so each friend is a single quick mesh. */
  function geometry(THREE, boxes) {
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const size = unit.attributes.position.count;
    const positions = new Float32Array(boxes.length * size * 3);
    const normals = new Float32Array(boxes.length * size * 3);
    const colors = new Float32Array(boxes.length * size * 3);
    const index = [];
    const color = new THREE.Color();
    boxes.forEach(([x, y, z, w, h, d, hex], b) => {
      color.set(hex);
      for (let i = 0; i < size; i += 1) {
        const at = (b * size + i) * 3;
        positions[at] = (x + unit.attributes.position.getX(i) * w) / 10;
        positions[at + 1] = (y + h / 2 + unit.attributes.position.getY(i) * h) / 10;
        positions[at + 2] = (z + unit.attributes.position.getZ(i) * d) / 10;
        normals.set([unit.attributes.normal.getX(i), unit.attributes.normal.getY(i), unit.attributes.normal.getZ(i)], at);
        colors.set([color.r, color.g, color.b], at);
      }
      for (let i = 0; i < unit.index.count; i += 1) index.push(b * size + unit.index.getX(i));
    });
    unit.dispose();
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    out.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    out.setIndex(index);
    return out;
  }

  NB.pals = {
    LIST,
    START,
    byId,
    geometry,
    boxes: (id) => (byId[id] ? byId[id].boxes() : PROPS[id]),
    /** "3 bunnies", "1 bunny" */
    name: (id, count = 1) => (byId[id].helper ? NB.friendName(id) : count === 1 ? byId[id].one : byId[id].many),
  };
})();
