/*
 * Original helper characters: the Cube Pups rescue crew and Pip the piglet.
 * Drawn as SVG so they stay crisp at any size and need no image files.
 */
(() => {
  "use strict";

  const NB = window.NB;

  NB.FRIENDS = {
    biscuit: {
      name: "Biscuit",
      kind: "pup",
      who: "the golden pup",
      number: 1,
      fur: "#F0BD72",
      ear: "#B97A35",
      muzzle: "#FFF1DA",
      scarf: "#E2363C",
      ears: "floppy",
      mark: "blaze",
      lines: [
        "Hi! I'm {name}! I love building with cubes!",
        "Woof! {name} can count to five. 1, 2, 3, 4, 5!",
        "Can you build a tall tower with me?",
      ],
    },
    pepper: {
      name: "Pepper",
      kind: "pup",
      who: "the grey pup",
      number: 2,
      fur: "#B9C3D0",
      ear: "#5F6B7D",
      muzzle: "#F4F7FB",
      scarf: "#2F8CFF",
      ears: "perky",
      mark: "patch",
      lines: [
        "Hello! I'm {name}! I'm super at counting!",
        "Woof woof! {name} knows that 2 and 3 make 5!",
        "Let's find the hiding cubes together!",
      ],
    },
    mochi: {
      name: "Mochi",
      kind: "pup",
      who: "the fluffy cream pup",
      number: 3,
      fur: "#FFF6EA",
      ear: "#E2BE93",
      muzzle: "#FFFFFF",
      scarf: "#FF5FAE",
      ears: "floppy",
      mark: "tuft",
      bow: true,
      lines: [
        "Hi hi! I'm {name}! I love shapes!",
        "Yip! {name} says a cube has 6 flat faces!",
        "Let's make a big box. 2 by 2 by 2!",
      ],
    },
    pip: {
      name: "Pip",
      kind: "piglet",
      who: "the piglet",
      number: 5,
      lines: [
        "Oink! I'm {name}! Number bonds are my favourite!",
        "Oink oink! {name} says 5 is 2 and 3!",
        "Let's make 10 together!",
      ],
    },
  };

  /** Which friend helps in which game. */
  NB.GAME_FRIEND = {
    build: "biscuit",
    rush: "pepper",
    cubes: "biscuit",
    town: "mochi",
    bonds: "pip",
    count: "biscuit",
    add: "pepper",
    compare: "mochi",
    train: "pip",
    bubbles: "mochi",
    story: "pip",
    pattern: "pepper",
    shapes: "mochi",
    measure: "biscuit",
  };

  NB.PUPS = ["biscuit", "pepper", "mochi"];

  /* Grown-ups can rename the friends. Names stay on this device only. */
  const NAMES_KEY = "numberblocks-friend-names";
  let customNames = {};
  try {
    customNames = JSON.parse(localStorage.getItem(NAMES_KEY) || "{}") || {};
  } catch {
    customNames = {};
  }

  NB.friendName = (id) => {
    const custom = typeof customNames[id] === "string" ? customNames[id].trim() : "";
    return custom || NB.FRIENDS[id]?.name || "Pup";
  };

  /** Ask for a new name for each friend. Empty answer = back to the original name. */
  NB.renameFriends = () => {
    for (const id of [...NB.PUPS, "pip"]) {
      const friend = NB.FRIENDS[id];
      const answer = window.prompt(`Name for ${friend.who} (now "${NB.friendName(id)}"). Leave empty for "${friend.name}".`, NB.friendName(id));
      if (answer === null) break;
      const clean = answer.replace(/[<>]/g, "").trim().slice(0, 16);
      if (clean && clean !== friend.name) customNames[id] = clean;
      else delete customNames[id];
    }
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(customNames));
    } catch {
      // Storage may be unavailable; names last for this visit.
    }
  };

  /* Little arm: a thick outlined stroke from the shoulder to a round paw. */
  function arm(side, up, fill, line, pawFill = fill) {
    const sx = side === "left" ? 38 : 62;
    const flip = (x) => (side === "left" ? x : 100 - x);
    const px = up ? flip(20) : flip(31);
    const py = up ? 60 : 88;
    const mid = up ? `Q ${flip(27)} 74 ${px} ${py}` : `Q ${flip(32)} 80 ${px} ${py}`;
    return `<g class="friend-arm ${side}">
        <path d="M ${sx} 76 ${mid}" fill="none" stroke="${line}" stroke-width="10.5" stroke-linecap="round"/>
        <path d="M ${sx} 76 ${mid}" fill="none" stroke="${fill}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="${px}" cy="${py}" r="5.6" fill="${pawFill}" stroke="${line}" stroke-width="1.8"/>
      </g>`;
  }

  function eyesFor(mood, ink, y = 42) {
    if (mood === "cheer") {
      return `<path d="M 33 ${y + 1} Q 38 ${y - 5} 43 ${y + 1}" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M 57 ${y + 1} Q 62 ${y - 5} 67 ${y + 1}" fill="none" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>`;
    }
    const look = mood === "think" ? 1.6 : 0;
    return `<ellipse cx="38" cy="${y}" rx="5.4" ry="6.4" fill="${ink}"/>
      <circle cx="${39.6 + look}" cy="${y - 2.4 - look}" r="2" fill="#fff"/><circle cx="${36.6}" cy="${y + 2.2}" r="0.9" fill="#fff"/>
      <ellipse cx="62" cy="${y}" rx="5.4" ry="6.4" fill="${ink}"/>
      <circle cx="${63.6 + look}" cy="${y - 2.4 - look}" r="2" fill="#fff"/><circle cx="${60.6}" cy="${y + 2.2}" r="0.9" fill="#fff"/>`;
  }

  /* A little number cube worn as a name tag. */
  function tag(n, x, y) {
    const color = NB.colorFor(n);
    const ink = n === 3 ? "#5a4500" : "#ffffff";
    return `<g class="friend-tag">
        <rect x="${x - 5.6}" y="${y - 5.6}" width="11.2" height="11.2" rx="2.6" fill="${color}" stroke="rgba(0,0,0,0.3)" stroke-width="1.3"/>
        <rect x="${x - 4}" y="${y - 4.4}" width="8" height="2.2" rx="1.1" fill="rgba(255,255,255,0.45)"/>
        <text x="${x}" y="${y + 3.3}" text-anchor="middle" font-size="8.6" font-weight="900" font-family="Fredoka, Arial Rounded MT Bold, Arial, sans-serif" fill="${ink}">${n}</text>
      </g>`;
  }

  function pupEars(f) {
    if (f.ears === "perky") {
      const one = (side) => {
        const m = (x) => (side === "left" ? x : 100 - x);
        return `<g class="friend-ear ${side}">
          <path d="M ${m(25)} 34 Q ${m(17)} 13 ${m(27)} 5 Q ${m(39)} 11 ${m(45)} 22 Z" fill="${f.ear}" stroke="${f.ear}" stroke-width="2" stroke-linejoin="round"/>
          <path d="M ${m(28)} 27 Q ${m(24)} 15 ${m(29)} 11 Q ${m(36)} 15 ${m(40)} 22 Z" fill="#F4B6C2"/>
          <path d="M ${m(27)} 5 Q ${m(33)} 4 ${m(36)} 12 Q ${m(30)} 13 ${m(27)} 5 Z" fill="${f.fur}"/>
        </g>`;
      };
      return one("left") + one("right");
    }
    return `<g class="friend-ear left"><ellipse cx="20" cy="40" rx="10.5" ry="21" transform="rotate(16 20 40)" fill="${f.ear}"/><ellipse cx="17" cy="54" rx="6" ry="6" fill="${f.ear}" opacity="0.6"/></g>
      <g class="friend-ear right"><ellipse cx="80" cy="40" rx="10.5" ry="21" transform="rotate(-16 80 40)" fill="${f.ear}"/><ellipse cx="83" cy="54" rx="6" ry="6" fill="${f.ear}" opacity="0.6"/></g>`;
  }

  function pupSvg(f, mood) {
    const ink = "#2a1d18";
    const up = mood === "cheer";
    const mouth =
      mood === "cheer"
        ? `<path d="M 41 60 Q 50 73 59 60 Z" fill="#5a2330"/><path d="M 45 65.5 Q 50 71 55 65.5" fill="#FF7A95"/>`
        : mood === "think"
          ? `<path d="M 45 63.5 Q 50 61.5 55 63.5" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`
          : `<path d="M 43 60 Q 46.5 64 50 60 Q 53.5 64 57 60" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/><path d="M 47 63 Q 50 69 53 63" fill="#FF7A95"/>`;
    const tuft =
      f.mark === "tuft"
        ? `<circle cx="42" cy="21" r="7" fill="${f.fur}" stroke="${f.ear}" stroke-width="2"/><circle cx="50" cy="16.5" r="8" fill="${f.fur}" stroke="${f.ear}" stroke-width="2"/><circle cx="58" cy="21" r="7" fill="${f.fur}" stroke="${f.ear}" stroke-width="2"/>`
        : "";
    const mark =
      f.mark === "blaze"
        ? `<path d="M 50 19 Q 44.5 33 47 46 L 53 46 Q 55.5 33 50 19 Z" fill="${f.muzzle}"/>`
        : f.mark === "patch"
          ? `<ellipse cx="62.5" cy="41" rx="10.5" ry="10" fill="${f.ear}" opacity="0.5"/>`
          : "";
    const bow = f.bow
      ? `<g transform="translate(67 19) rotate(18)"><path d="M 0 0 L -10 -7 L -10 7 Z M 0 0 L 10 -7 L 10 7 Z" fill="${f.scarf}" stroke="#a02a6a" stroke-width="1.5" stroke-linejoin="round"/><circle r="3.4" fill="${f.scarf}" stroke="#a02a6a" stroke-width="1.5"/></g>`
      : "";
    return `
      <ellipse cx="50" cy="96.5" rx="27" ry="3.3" fill="rgba(0,0,0,0.12)"/>
      <g class="friend-tail"><path d="M 64 88 Q 80 86 80 71" fill="none" stroke="${f.ear}" stroke-width="7.5" stroke-linecap="round"/></g>
      <ellipse cx="40" cy="93.5" rx="8.2" ry="4.6" fill="${f.fur}" stroke="${f.ear}" stroke-width="1.8"/>
      <ellipse cx="60" cy="93.5" rx="8.2" ry="4.6" fill="${f.fur}" stroke="${f.ear}" stroke-width="1.8"/>
      <path d="M 33.5 92 Q 31 72 50 70 Q 69 72 66.5 92 Q 50 96 33.5 92 Z" fill="${f.fur}" stroke="${f.ear}" stroke-width="2"/>
      <ellipse cx="50" cy="86" rx="9" ry="7" fill="${f.muzzle}"/>
      ${pupEars(f)}
      ${arm("left", up, f.fur, f.ear)}
      ${arm("right", up, f.fur, f.ear)}
      ${tuft}
      <ellipse cx="50" cy="44" rx="28" ry="26" fill="${f.fur}" stroke="${f.ear}" stroke-width="2"/>
      ${mark}
      <ellipse cx="50" cy="58" rx="15" ry="11" fill="${f.muzzle}"/>
      <ellipse cx="50" cy="52.5" rx="6" ry="4.4" fill="${ink}"/>
      <ellipse cx="48.4" cy="51.3" rx="1.8" ry="1.1" fill="#fff" opacity="0.7"/>
      ${eyesFor(mood, ink)}
      <ellipse cx="29" cy="55" rx="5" ry="3.2" fill="rgba(255,110,140,0.35)"/>
      <ellipse cx="71" cy="55" rx="5" ry="3.2" fill="rgba(255,110,140,0.35)"/>
      ${mouth}
      <path d="M 30.5 67 Q 50 77 69.5 67 L 67.5 72.5 Q 50 82 32.5 72.5 Z" fill="${f.scarf}" stroke="rgba(0,0,0,0.22)" stroke-width="1.4"/>
      ${tag(f.number, 50, 79)}
      ${bow}`;
  }

  function pigletSvg(mood) {
    const ink = "#3b1f2b";
    const pink = "#FFB8CB";
    const line = "#E5708F";
    const up = mood === "cheer";
    const mouth =
      mood === "cheer"
        ? `<path d="M 41 68 Q 50 79 59 68 Z" fill="#7a2a44"/><path d="M 45.5 73 Q 50 77 54.5 73" fill="#FF7A95"/>`
        : mood === "think"
          ? `<path d="M 45 70 Q 50 68.5 55 70" fill="none" stroke="#7a2a44" stroke-width="2.6" stroke-linecap="round"/>`
          : `<path d="M 42 68 Q 50 75 58 68" fill="none" stroke="#7a2a44" stroke-width="2.6" stroke-linecap="round"/>`;
    const petals = [0, 72, 144, 216, 288]
      .map((deg) => {
        const r = (deg * Math.PI) / 180;
        return `<circle cx="${(Math.cos(r) * 3.6).toFixed(2)}" cy="${(Math.sin(r) * 3.6).toFixed(2)}" r="3" fill="#FFE04D" stroke="#E0A800" stroke-width="0.8"/>`;
      })
      .join("");
    return `
      <ellipse cx="50" cy="96.5" rx="27" ry="3.3" fill="rgba(0,0,0,0.12)"/>
      <g class="friend-tail"><path d="M 65 87 Q 74 87 75 81 Q 76 75 71.5 75.5 Q 68 76.5 70.5 80 Q 73 82.5 78 79" fill="none" stroke="${line}" stroke-width="3" stroke-linecap="round"/></g>
      <ellipse cx="40" cy="93.5" rx="7.6" ry="4.4" fill="#C9557A"/>
      <ellipse cx="60" cy="93.5" rx="7.6" ry="4.4" fill="#C9557A"/>
      <path d="M 33.5 92 Q 31 72 50 70 Q 69 72 66.5 92 Q 50 96 33.5 92 Z" fill="${pink}" stroke="${line}" stroke-width="2"/>
      <path d="M 34 84 Q 50 80 66 84 L 66.5 91.6 Q 50 95.6 33.5 91.6 Z" fill="#4FC3A1" stroke="#2E8F73" stroke-width="1.6"/>
      <rect x="41" y="75" width="18" height="11" rx="3" fill="#4FC3A1" stroke="#2E8F73" stroke-width="1.6"/>
      <path d="M 41.5 77 L 37 71 M 58.5 77 L 63 71" stroke="#2E8F73" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="43.5" cy="78" r="1.6" fill="#FFE04D"/><circle cx="56.5" cy="78" r="1.6" fill="#FFE04D"/>
      <path d="M 46 82.5 Q 50 85.5 54 82.5" fill="none" stroke="#2E8F73" stroke-width="1.4" stroke-linecap="round"/>
      <g class="friend-ear left"><path d="M 26 31 L 21 8 L 43 20 Z" fill="${pink}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/><path d="M 27.5 25 L 25 13 L 37 20 Z" fill="#FF8FAE"/></g>
      <g class="friend-ear right"><path d="M 74 31 L 79 8 L 57 20 Z" fill="${pink}" stroke="${line}" stroke-width="2" stroke-linejoin="round"/><path d="M 72.5 25 L 75 13 L 63 20 Z" fill="#FF8FAE"/></g>
      ${arm("left", up, pink, line, "#FF94B2")}
      ${arm("right", up, pink, line, "#FF94B2")}
      <ellipse cx="50" cy="47" rx="29.5" ry="27" fill="${pink}" stroke="${line}" stroke-width="2"/>
      <g transform="translate(29 23)">${petals}<circle r="2.4" fill="#FF8A3D"/></g>
      ${eyesFor(mood, ink, 42)}
      <ellipse cx="50" cy="57" rx="12.5" ry="8.8" fill="#FF94B2" stroke="${line}" stroke-width="2"/>
      <ellipse cx="45.5" cy="57" rx="2.4" ry="3.4" fill="#B8476A"/>
      <ellipse cx="54.5" cy="57" rx="2.4" ry="3.4" fill="#B8476A"/>
      <ellipse cx="46.5" cy="53.5" rx="3" ry="1.4" fill="rgba(255,255,255,0.45)"/>
      <circle cx="29" cy="58" r="1" fill="#E5708F"/><circle cx="26.5" cy="55.5" r="1" fill="#E5708F"/><circle cx="31" cy="54.5" r="1" fill="#E5708F"/>
      <circle cx="71" cy="58" r="1" fill="#E5708F"/><circle cx="73.5" cy="55.5" r="1" fill="#E5708F"/><circle cx="69" cy="54.5" r="1" fill="#E5708F"/>
      <ellipse cx="27" cy="62" rx="5" ry="3.2" fill="rgba(255,80,120,0.3)"/>
      <ellipse cx="73" cy="62" rx="5" ry="3.2" fill="rgba(255,80,120,0.3)"/>
      ${mouth}`;
  }

  /** Returns an SVG element for a friend. mood: "happy" | "cheer" | "think". */
  NB.friendSvg = (id, mood = "happy") => {
    const friend = NB.FRIENDS[id] || NB.FRIENDS.biscuit;
    const svg = document.createElementNS(NB.SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", `friend-svg friend-${id}`);
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = friend.kind === "piglet" ? pigletSvg(mood) : pupSvg(friend, mood);
    NB.lockSvg(svg);
    return svg;
  };

  /** Swap the face of a friend already on screen (keeps its position/animations). */
  NB.setFriendMood = (holder, id, mood) => {
    if (!holder) return;
    holder.innerHTML = "";
    holder.appendChild(NB.friendSvg(id, mood));
    if (mood === "cheer") {
      holder.classList.remove("is-cheering");
      void holder.offsetWidth;
      holder.classList.add("is-cheering");
    }
  };

  /** A random hello line for a friend, with their (possibly custom) name. */
  NB.friendLine = (id) => {
    const friend = NB.FRIENDS[id] || NB.FRIENDS.biscuit;
    return NB.pick(friend.lines).replaceAll("{name}", NB.friendName(id));
  };

  /* ---------------------------------------------------------- title screen friends */
  const band = document.querySelector("#friendBand");
  const bandTimers = new Map();

  NB.renderFriendBand = () => {
    if (!band) return;
    band.innerHTML = "";
    [...NB.PUPS, "pip"].forEach((id, index) => {
      const button = NB.el("button", "friend-pal");
      button.type = "button";
      button.dataset.friend = id;
      button.style.animationDelay = `${index * -0.7}s`;
      button.setAttribute("aria-label", `Say hello to ${NB.friendName(id)}`);
      const holder = NB.el("span", "friend-pal-art");
      holder.appendChild(NB.friendSvg(id, "happy"));
      button.appendChild(holder);
      button.appendChild(NB.el("span", "friend-pal-name", NB.friendName(id)));
      band.appendChild(button);
    });
  };

  band?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-friend]");
    if (!button) return;
    const id = button.dataset.friend;
    NB.audio?.();
    NB.sfx?.pop?.();
    const holder = button.querySelector(".friend-pal-art");
    NB.setFriendMood(holder, id, "cheer");
    const rect = button.getBoundingClientRect();
    NB.sparkle?.(rect.left + rect.width / 2, rect.top + rect.height * 0.3, 8);
    NB.speak(NB.friendLine(id));
    window.clearTimeout(bandTimers.get(id));
    bandTimers.set(
      id,
      window.setTimeout(() => NB.setFriendMood(holder, id, "happy"), 1600)
    );
  });
})();
