/*
 * My Park: where rewards live.
 * Presents open into surprise things (decorations and number blocks 1 to 10). Drag to move, tap for a trick,
 * drop on the toybox to put away. Nothing is ever lost. Animal friends move in as stars add up,
 * and the helper friend counts everything in the park out loud.
 */
(() => {
  "use strict";

  const NB = window.NB;
  const rewards = NB.progress.rewards;
  const field = document.querySelector("#parkField");
  const bar = document.querySelector("#parkBar");
  const drawer = document.querySelector("#parkDrawer");
  const app = document.querySelector("#app");

  const MAX_PLACED = 30;

  /* e: picture, size: how big it stands next to the others */
  const KINDS = {
    tree: { e: "🌳", name: "tree", size: 1.5 },
    palm: { e: "🌴", name: "palm tree", size: 1.5 },
    sunflower: { e: "🌻", name: "sunflower", size: 0.95 },
    tulip: { e: "🌷", name: "tulip", size: 0.85 },
    mushroom: { e: "🍄", name: "mushroom", size: 0.8 },
    fountain: { e: "⛲", name: "fountain", size: 1.3 },
    wheel: { e: "🎡", name: "big wheel", size: 1.9 },
    carousel: { e: "🎠", name: "merry-go-round", size: 1.5 },
    coaster: { e: "🎢", name: "roller coaster", size: 1.9 },
    castle: { e: "🏰", name: "castle", size: 1.9 },
    house: { e: "🏠", name: "house", size: 1.5 },
    tent: { e: "⛺", name: "tent", size: 1.3 },
    circus: { e: "🎪", name: "circus", size: 1.7 },
    train: { e: "🚂", name: "train", size: 1.3 },
    engine: { e: "🚒", name: "fire engine", size: 1.3 },
    rocket: { e: "🚀", name: "rocket", size: 1.3 },
    boat: { e: "⛵", name: "boat", size: 1.2 },
    rainbow: { e: "🌈", name: "rainbow", size: 1.6 },
    balloon: { e: "🎈", name: "balloon", size: 1 },
    icecream: { e: "🍦", name: "ice cream", size: 1 },
    snowman: { e: "⛄", name: "snowman", size: 1.2 },
    teddy: { e: "🧸", name: "teddy bear", size: 1 },
    ball: { e: "⚽", name: "ball", size: 0.7 },
  };
  for (let n = 1; n <= 10; n += 1) KINDS[`block${n}`] = { block: n, name: `number ${n}` };

  /* ------------------------------------------------------------------ saved park */

  const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const inRange = (value, min, max) => NB.clamp(Number(value) || min, min, max);

  function normalizePark(raw) {
    const known = (list) => (Array.isArray(list) ? list : []).filter((thing) => thing && Object.hasOwn(KINDS, thing.kind));
    return {
      items: known(raw?.items).map((thing) => ({ id: newId(), kind: thing.kind, x: inRange(thing.x, 6, 94), y: inRange(thing.y, 38, 97) })),
      toybox: known(raw?.toybox).map((thing) => ({ id: newId(), kind: thing.kind })),
    };
  }

  const park = normalizePark(rewards.park);
  rewards.park = park;

  /** The roomiest of a few random spots, so new things don't land on top of old ones. */
  function freeSpot() {
    let best = null;
    for (let i = 0; i < 40; i += 1) {
      const spot = { x: NB.randomInt(9, 91), y: NB.randomInt(46, 94) };
      const room = Math.min(100, ...park.items.map((thing) => Math.hypot(thing.x - spot.x, (thing.y - spot.y) * 1.2)));
      if (!best || room > best.room) best = { ...spot, room };
    }
    return { x: best.x, y: best.y };
  }

  function addThing(kind) {
    const thing = { id: newId(), kind };
    if (park.items.length < MAX_PLACED) park.items.push({ ...thing, ...freeSpot() });
    else park.toybox.push(thing);
    return thing;
  }

  /** Open one present. Kinds she has fewest of come first, so early presents are all different. */
  function openPresent() {
    if (rewards.gifts <= 0) return null;
    const owned = [...park.items, ...park.toybox].map((thing) => thing.kind);
    const count = (kind) => owned.filter((other) => other === kind).length;
    const [kind] = NB.shuffle(Object.keys(KINDS)).sort((a, b) => count(a) - count(b));
    rewards.gifts -= 1;
    const thing = addThing(kind);
    NB.saveProgress();
    return thing;
  }

  /* ------------------------------------------------------------------ drawing */

  let active = false;
  let timers = [];
  let counting = false;
  let drawerOpen = false;

  function later(fn, ms) {
    timers.push(window.setTimeout(fn, ms));
  }

  function stopCounting() {
    timers.forEach((id) => window.clearTimeout(id));
    timers = [];
    counting = false;
    field.querySelectorAll(".park-count").forEach((badge) => badge.remove());
  }

  function unitSize() {
    const rect = field.getBoundingClientRect();
    return NB.clamp(Math.min(rect.width / 7.4, rect.height / 6), 34, 80);
  }

  function picture(kind, size) {
    const info = KINDS[kind];
    const art = NB.el("span", "park-art");
    if (info.block) {
      const rows = NB.getShape(info.block).rows;
      art.classList.add("is-block");
      art.appendChild(NB.createBlock(info.block, { unit: Math.max(8, Math.min(size * 0.55, (size * 2.3) / rows)), preview: true }));
    } else {
      art.textContent = info.e;
      art.style.fontSize = `${size * info.size}px`;
    }
    return art;
  }

  /** Put a thing on its spot (it must be in the field already, so its width is known). */
  function place(element, thing) {
    const depth = 0.62 + (thing.y / 100) * 0.46; // further back = smaller
    // Wide things near a side are nudged in so they are never cut off.
    const half = field.clientWidth ? NB.clamp(((element.offsetWidth * depth) / 2 / field.clientWidth) * 100, 0, 50) : 0;
    element.style.left = `${NB.clamp(thing.x, half, 100 - half)}%`;
    element.style.top = `${thing.y}%`;
    element.style.zIndex = String(Math.round(thing.y * 10));
    element.style.setProperty("--depth", depth.toFixed(3));
  }

  function renderField() {
    stopCounting();
    field.querySelectorAll(".park-item, .park-critter, .park-empty").forEach((element) => element.remove());
    const size = unitSize();
    const friends = NB.parkFriends();
    friends.forEach((friend, index) => {
      const critter = NB.el("button", `park-critter${index % 2 ? " is-alt" : ""}`, null);
      critter.type = "button";
      critter.dataset.critter = String(index);
      critter.setAttribute("aria-label", friend.name);
      // Spread over the hills: a fixed step keeps neighbours in the list apart.
      critter.style.left = `${10 + ((index * 37) % 80)}%`;
      critter.style.top = `${38 + ((index * 23) % 52)}%`;
      critter.style.zIndex = String(380 + ((index * 23) % 52) * 10);
      critter.style.fontSize = `${size * 0.82}px`;
      critter.style.animationDelay = `${-index * 1.7}s`;
      critter.style.animationDuration = `${6 + (index % 5)}s`;
      critter.appendChild(NB.el("span", "park-critter-face", friend.e));
      field.appendChild(critter);
    });
    park.items.forEach((thing) => {
      const item = NB.el("button", "park-item");
      item.type = "button";
      item.dataset.id = thing.id;
      item.setAttribute("aria-label", KINDS[thing.kind].name);
      item.appendChild(picture(thing.kind, size));
      field.appendChild(item);
      place(item, thing);
    });
    if (!park.items.length) field.appendChild(NB.el("p", "park-empty", rewards.gifts ? "Tap the 🎁 to open a present!" : "Finish a game to get a present!"));
  }

  function renderBar() {
    bar.innerHTML = "";
    const add = (action, text, label, className = "") => {
      const el = NB.el("button", `park-tool ${className}`.trim(), text);
      el.type = "button";
      el.dataset.action = action;
      el.setAttribute("aria-label", label);
      bar.appendChild(el);
    };
    const trophies = NB.GAMES.filter((game) => NB.hasTrophy(game.id)).length;
    add("gift", `🎁 ${rewards.gifts}`, `Open a present, ${rewards.gifts} waiting`, rewards.gifts ? "is-gift has-gifts" : "is-gift");
    add("toybox", `🧸 ${park.toybox.length}`, `Toybox, ${park.toybox.length} things`, drawerOpen ? "is-toybox is-on" : "is-toybox");
    add("trophies", `🏆 ${trophies}`, `Trophies, ${trophies} won`);

    const next = NB.nextParkFriend();
    const info = document.querySelector("#parkNext");
    info.innerHTML = "";
    if (next) {
      info.append(NB.el("span", "park-next-face", next.e), NB.el("span", "", `Next friend in ${next.at - NB.progress.stars} ⭐`));
    } else {
      info.append(NB.el("span", "", "🎉 Every friend lives here!"));
    }
  }

  function renderDrawer() {
    drawer.hidden = !drawerOpen;
    drawer.innerHTML = "";
    if (!drawerOpen) return;
    if (!park.toybox.length) {
      drawer.appendChild(NB.el("p", "", "The toybox is empty. Drag something onto the 🧸 to put it away."));
      return;
    }
    park.toybox.forEach((thing) => {
      const button = NB.el("button", "park-toy");
      button.type = "button";
      button.dataset.toy = thing.id;
      button.setAttribute("aria-label", `Take out the ${KINDS[thing.kind].name}`);
      button.appendChild(picture(thing.kind, 26));
      drawer.appendChild(button);
    });
  }

  function render() {
    renderField();
    renderBar();
    renderDrawer();
  }

  function hop(element) {
    element.classList.remove("is-hopping");
    void element.offsetWidth;
    element.classList.add("is-hopping");
  }

  /* ------------------------------------------------------------------ presents */

  function showPresent() {
    if (document.querySelector(".present-pop")) return;
    if (rewards.gifts <= 0) {
      NB.sfx.boing();
      NB.toast("<b>Finish a game to get a 🎁!</b>", 2000);
      NB.speak("Finish a game to get a present!");
      return;
    }
    const pop = NB.el("div", "overlay is-open present-pop");
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-modal", "true");
    pop.setAttribute("aria-label", "A present");
    app.appendChild(pop);

    const wrapped = () => {
      pop.innerHTML = "";
      const box = NB.el("button", "present-box", "🎁");
      box.type = "button";
      box.setAttribute("aria-label", "Open the present");
      pop.append(box, NB.el("p", "present-text", "Tap to open!"));
      NB.sfx.pick();
      box.addEventListener("click", () => {
        if (box.disabled) return;
        box.disabled = true;
        // Saved the moment it is tapped: leaving during the animation keeps the prize.
        const thing = openPresent();
        box.classList.add("is-opening");
        NB.sfx.tick();
        window.setTimeout(() => pop.isConnected && reveal(thing), 650);
      });
    };

    const reveal = (thing) => {
      const info = KINDS[thing.kind];
      pop.innerHTML = "";
      const prize = NB.el("div", "present-prize");
      prize.appendChild(picture(thing.kind, 84));
      const actions = NB.el("div", "present-actions");
      if (rewards.gifts > 0) {
        const more = NB.el("button", "big-button next", `Open another (${rewards.gifts})`);
        more.type = "button";
        more.addEventListener("click", wrapped);
        actions.appendChild(more);
      }
      const done = NB.el("button", "big-button again", "See my park");
      done.type = "button";
      done.addEventListener("click", () => {
        NB.sfx.tap();
        pop.remove();
        render();
        const item = field.querySelector(`[data-id="${thing.id}"]`);
        if (item) {
          hop(item);
          const c = NB.centerOf(item);
          NB.sparkle(c.x, c.y, 12);
        }
      });
      actions.appendChild(done);
      pop.append(prize, NB.el("p", "present-text", `${info.name[0].toUpperCase()}${info.name.slice(1)}!`), actions);
      NB.sfx.fanfare();
      NB.confetti(window.innerWidth / 2, window.innerHeight * 0.38, { count: 40, power: 1.1 });
      NB.speak(info.block ? `Wow! Number ${info.block}!` : `Wow! A ${info.name}!`);
    };
    wrapped();
  }

  /* ------------------------------------------------------------------ trophies */

  function showTrophies() {
    const overlay = NB.el("div", "overlay is-open");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "My trophies");
    const card = NB.el("div", "overlay-card scroll-area trophy-card");
    const shelf = NB.el("div", "trophy-shelf");
    NB.GAMES.forEach((game) => {
      const won = NB.hasTrophy(game.id);
      const cup = NB.el("div", `trophy${won ? " is-won" : ""}`);
      const progress = game.id === "build" ? `${NB.progress.built.length}/9 numbers` : `${NB.levelStarTotal(game.id)}/9 ⭐`;
      cup.append(NB.el("span", "trophy-cup", "🏆"), NB.el("strong", "", game.title), NB.el("span", "", won ? "Gold!" : progress));
      shelf.appendChild(cup);
    });
    const back = NB.el("button", "plain-button", "Back");
    back.type = "button";
    const close = () => {
      NB.sfx.tap();
      overlay.remove();
    };
    back.addEventListener("click", close);
    overlay.addEventListener("click", (event) => event.target === overlay && close());
    card.append(NB.el("h2", "", "🏆 My trophies"), NB.el("p", "overlay-sub", "Get 3 stars on every level of a game!"), shelf, back);
    overlay.appendChild(card);
    app.appendChild(overlay);
    NB.speak("Get 3 stars on every level to win a gold trophy!");
  }

  /* ------------------------------------------------------------------ count my park */

  function countPark() {
    if (counting) {
      stopCounting();
      NB.stopSpeaking();
      return;
    }
    const items = [...field.querySelectorAll(".park-item")];
    if (!items.length) {
      NB.speak("Your park is empty. Open a present first!");
      return;
    }
    counting = true;
    // Left to right, the way she would point.
    items.sort((a, b) => parseFloat(a.style.left) - parseFloat(b.style.left));
    items.forEach((item, index) => {
      later(() => {
        item.appendChild(NB.el("span", "park-count", index + 1));
        hop(item);
        NB.sfx.note(index + 1);
        NB.speak(index + 1);
      }, index * 750);
    });
    later(() => {
      NB.speak(`You have ${items.length} ${items.length === 1 ? "thing" : "things"} in your park!`);
      NB.toast(`<b>${items.length} ${items.length === 1 ? "thing" : "things"} in your park!</b>`, 2600);
    }, items.length * 750);
    later(stopCounting, items.length * 750 + 2800);
  }

  /* ------------------------------------------------------------------ drag, tap */

  let drag = null;
  const overToybox = (x, y) => {
    const rect = bar.querySelector(".is-toybox").getBoundingClientRect();
    return x > rect.left - 14 && x < rect.right + 14 && y > rect.top - 14 && y < rect.bottom + 14;
  };

  field.addEventListener("pointerdown", (event) => {
    const item = event.target.closest(".park-item");
    if (!item || drag) return;
    const thing = park.items.find((other) => other.id === item.dataset.id);
    if (!thing) return;
    const rect = field.getBoundingClientRect();
    drag = {
      item,
      thing,
      rect,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: event.clientX - (rect.left + (parseFloat(item.style.left) / 100) * rect.width),
      dy: event.clientY - (rect.top + (thing.y / 100) * rect.height),
      from: { x: thing.x, y: thing.y },
      moved: false,
    };
    item.setPointerCapture(event.pointerId);
  });

  field.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
      stopCounting();
      drag.moved = true;
      drag.item.classList.add("is-dragging");
      NB.sfx.pick();
    }
    const { rect, item } = drag;
    // Follow the finger anywhere (the toybox is outside the field); the spot is tidied on drop.
    item.style.left = `${((event.clientX - drag.dx - rect.left) / rect.width) * 100}%`;
    item.style.top = `${((event.clientY - drag.dy - rect.top) / rect.height) * 100}%`;
    bar.querySelector(".is-toybox").classList.toggle("is-target", overToybox(event.clientX, event.clientY));
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { item, thing, moved } = drag;
    drag = null;
    item.classList.remove("is-dragging");
    if (!moved) {
      if (event.type === "pointerup") trick(item, thing);
      return;
    }
    if (event.type === "pointerup" && overToybox(event.clientX, event.clientY)) {
      park.items.splice(park.items.indexOf(thing), 1);
      park.toybox.push({ id: thing.id, kind: thing.kind });
      NB.sfx.poof();
      NB.saveProgress();
      render();
      return;
    }
    thing.x = NB.clamp(parseFloat(item.style.left), 6, 94);
    thing.y = NB.clamp(parseFloat(item.style.top), 38, 97);
    place(item, thing);
    bar.querySelector(".is-toybox").classList.remove("is-target");
    NB.sfx.drop();
    NB.saveProgress();
  }
  field.addEventListener("pointerup", endDrag);
  field.addEventListener("pointercancel", endDrag);

  function trick(item, thing) {
    const info = KINDS[thing.kind];
    const c = NB.centerOf(item);
    hop(item);
    NB.sparkle(c.x, c.y, 8);
    if (info.block) NB.sfx.note(info.block);
    else if (thing.kind === "train") NB.sfx.choo();
    else NB.sfx.boing();
    NB.speak(info.block || info.name);
  }

  field.addEventListener("click", (event) => {
    const critter = event.target.closest(".park-critter");
    if (critter) {
      const friend = NB.PARK_FRIENDS[Number(critter.dataset.critter)];
      hop(critter.firstChild);
      NB.sfx.pop();
      NB.speak(`Hello, ${friend.name}!`);
    } else if (event.detail === 0 && event.target.closest(".park-item")) {
      // Keyboard press (no pointer): do the trick.
      const item = event.target.closest(".park-item");
      const thing = park.items.find((other) => other.id === item.dataset.id);
      if (thing) trick(item, thing);
    }
  });

  bar.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    NB.audio();
    NB.sfx.tap();
    if (action === "gift") showPresent();
    if (action === "trophies") showTrophies();
    if (action === "toybox") {
      drawerOpen = !drawerOpen;
      renderBar();
      renderDrawer();
    }
  });

  drawer.addEventListener("click", (event) => {
    const id = event.target.closest("[data-toy]")?.dataset.toy;
    const index = park.toybox.findIndex((thing) => thing.id === id);
    if (index < 0) return;
    if (park.items.length >= MAX_PLACED) {
      NB.toast("<b>Your park is full!</b> Put something away first.", 2400);
      return;
    }
    const [thing] = park.toybox.splice(index, 1);
    park.items.push({ ...thing, ...freeSpot() });
    NB.saveProgress();
    NB.sfx.pop();
    render();
    const item = field.querySelector(`[data-id="${thing.id}"]`);
    if (item) hop(item);
  });

  const counter = document.querySelector("#parkCounter");
  counter.addEventListener("click", () => {
    NB.audio();
    countPark();
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (active && !drag) renderField();
    }, 150);
  });

  /* ------------------------------------------------------------------ enter / exit */

  NB.registerGame("park", {
    start() {
      active = true;
      drawerOpen = false;
      NB.showScreen("park");
      counter.innerHTML = "";
      const art = NB.el("span", "park-counter-art");
      art.appendChild(NB.friendSvg("pip", "happy"));
      counter.append(art, NB.el("span", "", "Count!"));
      render();
      if (rewards.gifts) NB.speak(`Welcome to your park! You have ${rewards.gifts} ${rewards.gifts === 1 ? "present" : "presents"} to open!`);
      else NB.speak("Welcome to your park!");
    },
    stop() {
      active = false;
      drag = null;
      stopCounting();
      document.querySelector(".present-pop")?.remove();
    },
  });
})();
