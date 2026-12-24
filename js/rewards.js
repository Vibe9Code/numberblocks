/*
 * Rewards, matching the family's Happy Spelling game. One currency: stars.
 *   treat jar  – optional daily star goal for a real-life treat, locked with a grown-up PIN
 *   quest      – three games to finish today, for extra presents
 *   presents   – every finished game leaves one, opened in My Park (park.js)
 *   friends    – animals that move into the park as stars add up
 *   trophies   – 3 stars on every level of a game
 * Everything is saved inside NB.progress.rewards on this device only.
 */
(() => {
  "use strict";

  const NB = window.NB;

  const MAX_PLAYS = 2; // rounds of one game that count toward the treat each day
  const MAX_BONUS = 3; // Build Lab / Free Build stars that count each day
  const MAX_OWED = 7;
  const QUEST_PRESENTS = 2;
  const WELCOME_PRESENTS = 3;
  const DEFAULT_TREAT = { enabled: false, target: 12, treat: "🍬 1 candy", pin: "" };

  NB.PARK_FRIENDS = [
    ["🐝", "bee"], ["🦋", "butterfly"], ["🐞", "ladybird"], ["🐌", "snail"], ["🐰", "bunny"], ["🐱", "kitten"],
    ["🐦", "bird"], ["🐢", "turtle"], ["🐸", "frog"], ["🐥", "chick"], ["🦊", "fox"], ["🐼", "panda"],
    ["🐨", "koala"], ["🦉", "owl"], ["🐑", "sheep"], ["🐮", "cow"], ["🐴", "pony"], ["🐘", "elephant"],
    ["🦒", "giraffe"], ["🐧", "penguin"], ["🐬", "dolphin"], ["🦖", "dinosaur"], ["🐲", "dragon"], ["🦄", "unicorn"],
  ].map(([e, name], index) => ({ e, name, at: index < 10 ? (index + 1) * 5 : 50 + (index - 9) * 10 }));

  /* ------------------------------------------------------------------ saved state */

  const whole = (value, max = 1e6) => Math.max(0, Math.min(max, Math.floor(Number(value) || 0)));
  const isPin = (value) => typeof value === "string" && /^\d{4}$/.test(value);
  const clampTarget = (value) => NB.clamp(Math.round(Number(value) || DEFAULT_TREAT.target), 3, 50);

  NB.localDate = (time = Date.now()) => {
    const d = new Date(time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  function countMap(raw) {
    const map = {};
    if (raw && typeof raw === "object") Object.entries(raw).forEach(([id, count]) => (map[id] = whole(count)));
    return map;
  }

  function normalize(raw) {
    const r = raw && typeof raw === "object" ? raw : {};
    const goal = r.treat && typeof r.treat === "object" ? r.treat : {};
    const daily = r.daily && typeof r.daily === "object" ? r.daily : {};
    const ids = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === "string") : []);
    return {
      treat: {
        enabled: Boolean(goal.enabled) && isPin(goal.pin),
        target: clampTarget(goal.target),
        treat: typeof goal.treat === "string" && goal.treat.trim() ? goal.treat.slice(0, 40) : DEFAULT_TREAT.treat,
        pin: isPin(goal.pin) ? goal.pin : "",
      },
      daily: {
        date: typeof daily.date === "string" ? daily.date : "",
        stars: whole(daily.stars),
        plays: countMap(daily.plays),
        bonus: countMap(daily.bonus),
        claimed: Boolean(daily.claimed),
        quest: ids(daily.quest).slice(0, 3),
        done: ids(daily.done),
      },
      owed: (Array.isArray(r.owed) ? r.owed : [])
        .filter((o) => o && typeof o.date === "string" && typeof o.treat === "string")
        .slice(-MAX_OWED),
      gifts: raw ? whole(r.gifts, 999) : WELCOME_PRESENTS,
      park: r.park && typeof r.park === "object" ? r.park : { items: [], toybox: [] },
    };
  }

  const rewards = normalize(NB.progress.rewards);
  NB.progress.rewards = rewards;

  /** A new day: an earned treat nobody handed over is kept, then the jar empties. */
  function refreshDay() {
    const today = NB.localDate();
    const { daily, treat } = rewards;
    if (daily.date === today && daily.quest.length === 3) return false;
    if (daily.date === today) {
      daily.quest = pickQuest();
      NB.saveProgress();
      return true;
    }
    if (daily.date && treat.enabled && !daily.claimed && daily.stars >= treat.target) {
      rewards.owed = [...rewards.owed, { date: daily.date, treat: treat.treat }].slice(-MAX_OWED);
    }
    rewards.daily = { date: today, stars: 0, plays: {}, bonus: {}, claimed: false, quest: pickQuest(), done: [] };
    NB.saveProgress();
    return true;
  }

  /** One number game, one thinking game, and the game with the fewest stars so far. */
  function pickQuest() {
    const now = new Date();
    const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    const ranked = NB.GAMES.filter((game) => game.levels);
    const numbers = ranked.filter((game) => game.section !== "think");
    const think = ranked.filter((game) => game.section === "think");
    const first = numbers[(day * 3) % numbers.length].id;
    const second = think[day % think.length].id;
    const rest = ranked.filter((game) => game.id !== first && game.id !== second);
    const fewest = Math.min(...rest.map((game) => NB.levelStarTotal(game.id)));
    const weakest = rest.filter((game) => NB.levelStarTotal(game.id) === fewest);
    return [first, second, weakest[day % weakest.length].id];
  }

  /* ------------------------------------------------------------------ rules */

  NB.levelStarTotal = (id) => {
    const stars = NB.progress.games[id]?.levelStars || {};
    return [1, 2, 3].reduce((sum, level) => sum + (stars[level] || 0), 0);
  };

  NB.hasTrophy = (id) => (id === "build" ? NB.progress.built.length >= 9 : NB.levelStarTotal(id) >= 9);

  NB.parkFriends = () => NB.PARK_FRIENDS.filter((friend) => NB.progress.stars >= friend.at);
  NB.nextParkFriend = () => NB.PARK_FRIENDS.find((friend) => NB.progress.stars < friend.at) || null;

  /**
   * The one place stars are given. Saved straight away, so leaving the results card early loses nothing.
   * bonus: a single star inside Build Lab / Free Build (no present, no quest tick).
   */
  NB.award = (count, id, { bonus = false } = {}) => {
    refreshDay();
    const { daily, treat } = rewards;
    const out = { stars: 0, friends: [], gifts: 0, counted: 0, capped: false, reachedGoal: false, questTick: false, questDone: false };
    if (count <= 0) return out;
    const friendsBefore = NB.parkFriends().length;
    const dayBefore = daily.stars;
    NB.progress.stars += count;
    out.stars = count;
    out.friends = NB.parkFriends().slice(friendsBefore);

    const counter = bonus ? daily.bonus : daily.plays;
    const limit = bonus ? MAX_BONUS : MAX_PLAYS;
    out.capped = (counter[id] || 0) >= limit;
    if (!out.capped) {
      counter[id] = (counter[id] || 0) + 1;
      daily.stars += count;
      out.counted = count;
    }
    out.reachedGoal = treat.enabled && !daily.claimed && dayBefore < treat.target && daily.stars >= treat.target;

    if (!bonus) {
      out.gifts = 1;
      if (daily.quest.includes(id) && !daily.done.includes(id)) {
        daily.done.push(id);
        out.questTick = true;
        out.questDone = daily.quest.every((game) => daily.done.includes(game));
        if (out.questDone) out.gifts += QUEST_PRESENTS;
      }
      rewards.gifts += out.gifts;
    }
    NB.saveProgress();
    return out;
  };

  /** A bonus star while playing: bump the counter and announce anything it unlocked. */
  NB.awardBonus = (id) => {
    const out = NB.award(1, id, { bonus: true });
    NB.showStars();
    if (out.reachedGoal) {
      window.setTimeout(() => {
        const { icon, label, speech } = splitTreat(rewards.treat.treat);
        NB.toast(`<b>${icon} You earned ${safe(label)}!</b> Go show a grown-up!`, 4000);
        NB.speak(`You did it! You earned ${speech}! Go show a grown-up!`);
      }, 2600);
    } else if (out.friends.length) {
      window.setTimeout(() => NB.toast(`<b>${out.friends[0].e} A new friend moved into your park!</b>`, 3000), 2600);
    }
  };

  const safe = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const starWord = (n) => `${n} more ${n === 1 ? "star" : "stars"}`;

  /** "🍬 1 candy" → icon, label for the screen, and words for the voice. */
  function splitTreat(raw) {
    const text = raw.trim() || DEFAULT_TREAT.treat;
    const match = text.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*(.*)$/u);
    const label = (match ? match[2] : text).trim() || "your treat";
    const speech = label.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").trim() || "your treat";
    return { icon: match ? match[1] : "🎁", label, speech };
  }

  /* ------------------------------------------------------------------ PIN pad */

  const app = document.querySelector("#app");

  /** Happy Spelling lives on the same website, so its PIN can be offered here (read only). */
  function spellingGoal() {
    try {
      const goal = JSON.parse(localStorage.getItem("htl.progress.v1") || "{}")?.treatGoal;
      return goal && isPin(goal.pin) ? goal : null;
    } catch {
      return null;
    }
  }

  function button(className, text, onClick, label) {
    const el = NB.el("button", className, text);
    el.type = "button";
    if (label) el.setAttribute("aria-label", label);
    el.addEventListener("click", onClick);
    return el;
  }

  function makeSum() {
    const a = NB.randomInt(6, 9);
    const b = NB.randomInt(6, 9);
    const c = NB.randomInt(11, 29);
    return { text: `${a} × ${b} + ${c}`, answer: String(a * b + c) };
  }

  /** mode "verify" checks `pin`; "create" asks for a new PIN twice. Calls onSuccess(pin). */
  function askPin({ mode, pin = "", title, subtitle, onSuccess }) {
    let stage = mode === "create" ? "create" : "verify";
    let digits = "";
    let first = "";
    let busy = false;
    let sum = makeSum();

    const overlay = NB.el("div", "overlay is-open pin-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", title);
    const card = NB.el("div", "overlay-card scroll-area pin-card");
    const lock = NB.el("div", "pin-lock", "🔐");
    const heading = NB.el("h2", "", title);
    const sub = NB.el("p", "overlay-sub pin-sub", subtitle);
    const shown = NB.el("div", "pin-dots");
    const error = NB.el("p", "pin-error");
    error.setAttribute("role", "alert");
    const pad = NB.el("div", "pin-pad");
    const forgot = button("pin-link", "Forgot PIN?", () => {
      stage = "recover";
      sum = makeSum();
      error.textContent = "";
      draw();
    });

    function close() {
      window.removeEventListener("keydown", onKey);
      overlay.remove();
    }

    function draw(keepDigits = false) {
      if (!keepDigits) digits = "";
      busy = false;
      lock.textContent = stage === "recover" ? "🧮" : "🔐";
      if (stage === "confirm") {
        heading.textContent = "Confirm your PIN";
        sub.textContent = "Enter the same 4 digits once more.";
      } else if (stage === "recover") {
        heading.textContent = "Reset grown-up PIN";
        sub.textContent = "Solve this to choose a new PIN:";
      } else if (stage === "create" && mode !== "create") {
        heading.textContent = "Choose a new 4-digit PIN";
        sub.textContent = "Only grown-ups should know it.";
      } else {
        heading.textContent = title;
        sub.textContent = subtitle;
      }
      shown.innerHTML = "";
      shown.className = stage === "recover" ? "pin-sum" : "pin-dots";
      if (stage === "recover") {
        shown.textContent = `${sum.text} = ${digits || "?"}`;
      } else {
        for (let i = 0; i < 4; i += 1) shown.appendChild(NB.el("span", `pin-dot${i < digits.length ? " is-filled" : ""}`));
      }
      forgot.hidden = stage !== "verify";
      ok.disabled = stage !== "recover" || !digits;
      ok.classList.toggle("is-unused", stage !== "recover");
    }

    function fail(message) {
      NB.sfx.wrong();
      error.textContent = message;
      card.classList.remove("is-shaking");
      void card.offsetWidth;
      card.classList.add("is-shaking");
      draw();
    }

    function succeed(value) {
      NB.sfx.correct();
      close();
      onSuccess(value);
    }

    function check() {
      if (stage === "recover") {
        if (digits === sum.answer) {
          stage = "create";
          error.textContent = "";
          draw();
        } else {
          sum = makeSum();
          fail("Not quite. Try this one.");
        }
      } else if (stage === "verify") {
        if (digits === pin) succeed(digits);
        else fail("Wrong PIN. Try again.");
      } else if (stage === "create") {
        first = digits;
        stage = "confirm";
        draw();
      } else if (digits === first) {
        succeed(digits);
      } else {
        stage = "create";
        fail("The PINs did not match. Choose again.");
      }
    }

    function press(digit) {
      if (busy) return;
      const max = stage === "recover" ? 3 : 4;
      if (digits.length >= max) return;
      NB.sfx.tap();
      error.textContent = "";
      digits += digit;
      draw(true);
      if (stage !== "recover" && digits.length === 4) {
        busy = true;
        window.setTimeout(check, 160); // let the last dot show
      }
    }

    function back() {
      if (busy) return;
      digits = digits.slice(0, -1);
      draw(true);
    }

    function onKey(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === "Backspace") back();
      else if (event.key === "Escape") close();
      else if (event.key === "Enter" && stage === "recover" && digits) check();
      else return;
      event.preventDefault();
    }

    for (let n = 1; n <= 9; n += 1) pad.appendChild(button("pin-key", n, () => press(String(n))));
    const ok = button("pin-key pin-ok", "✓", check, "Check answer");
    pad.appendChild(ok);
    pad.appendChild(button("pin-key", 0, () => press("0")));
    pad.appendChild(button("pin-key", "⌫", back, "Delete digit"));
    card.append(lock, heading, sub, shown, error, pad, forgot, button("plain-button", "Cancel", close));
    overlay.appendChild(card);
    app.appendChild(overlay);
    window.addEventListener("keydown", onKey);
    draw();
  }

  /** Marking a treat as given always needs the PIN. */
  function giveTreat(label, done) {
    NB.sfx.tap();
    askPin({
      mode: "verify",
      pin: rewards.treat.pin,
      title: "Mark treat given",
      subtitle: `Enter your 4-digit PIN after giving ${label}.`,
      onSuccess: () => {
        done();
        NB.saveProgress();
        NB.sfx.fanfare();
        NB.renderRewards();
      },
    });
  }

  /* ------------------------------------------------------------------ title screen: treat jar */

  const treatSlot = document.querySelector("#treatSlot");
  const questSlot = document.querySelector("#questSlot");

  function treatCard(className, onTap, ...children) {
    const card = NB.el("section", `treat-card ${className}`);
    const top = button("treat-top", null, () => {
      NB.audio();
      NB.sfx.pop();
      NB.speak(onTap());
    });
    top.append(...children);
    card.appendChild(top);
    return card;
  }

  function treatText(title, sub) {
    const text = NB.el("span", "treat-text");
    text.append(NB.el("strong", "", title), NB.el("span", "", sub));
    return text;
  }

  function renderTreats() {
    treatSlot.innerHTML = "";
    const { owed, treat, daily } = rewards;
    if (owed.length) {
      const { icon, label, speech } = splitTreat(owed[0].treat);
      const card = treatCard(
        "is-ready",
        () => `Your treat is waiting: ${speech}! Go show a grown-up!`,
        NB.el("span", "treat-icon", icon),
        treatText(`Your treat is waiting: ${label}!`, owed.length > 1 ? `and ${owed.length - 1} more` : "You earned it on another day.")
      );
      card.appendChild(button("treat-given", "🔐 Grown-up: Treat given ✓", () => giveTreat(label, () => rewards.owed.shift())));
      treatSlot.appendChild(card);
    }
    if (!treat.enabled) return;

    const { icon, label, speech } = splitTreat(treat.treat);
    const left = Math.max(0, treat.target - daily.stars);
    if (daily.claimed) {
      treatSlot.appendChild(
        treatCard(
          "is-claimed",
          () => `You already earned ${speech} today! A new treat jar starts tomorrow!`,
          NB.el("span", "treat-icon", icon),
          treatText(`${label} earned today! ✓`, "New treat jar tomorrow!")
        )
      );
    } else if (left === 0) {
      const friend = NB.el("span", "treat-friend");
      friend.appendChild(NB.friendSvg("biscuit", "cheer"));
      const card = treatCard(
        "is-ready",
        () => `You did it! You earned ${speech}! Go show a grown-up!`,
        NB.el("span", "treat-icon", icon),
        treatText(`🎉 You earned ${label}!`, "Go show a grown-up!"),
        friend
      );
      card.appendChild(button("treat-given", "🔐 Grown-up: Treat given ✓", () => giveTreat(label, () => (rewards.daily.claimed = true))));
      treatSlot.appendChild(card);
    } else {
      const full = Math.round((daily.stars / treat.target) * 100);
      const jar = NB.el("span", "treat-jar");
      jar.style.setProperty("--fill", `${full}%`);
      const glass = NB.el("span", "treat-glass");
      glass.append(NB.el("span", "treat-fill"), NB.el("span", "treat-jar-stars", "★".repeat(Math.round(full / 12.5))));
      jar.append(NB.el("span", "treat-lid", icon), glass);
      const text = treatText(`${daily.stars} / ${treat.target} stars today`, daily.stars ? `${starWord(left)} to ${label}!` : `Earn ${treat.target} ⭐ today for ${label}!`);
      const track = NB.el("span", "treat-track");
      track.style.setProperty("--fill", `${full}%`);
      text.insertBefore(track, text.lastChild);
      treatSlot.appendChild(
        treatCard(
          "is-filling",
          () => (daily.stars ? `You have ${daily.stars} ${daily.stars === 1 ? "star" : "stars"} today! ${starWord(left)} to ${speech}!` : `Earn ${treat.target} stars today for ${speech}!`),
          jar,
          text
        )
      );
    }
  }

  /* ------------------------------------------------------------------ title screen: quest + park */

  function renderQuest() {
    questSlot.innerHTML = "";
    const { daily, gifts } = rewards;
    const done = daily.quest.every((id) => daily.done.includes(id));

    const quest = NB.el("section", `quest-card${done ? " is-done" : ""}`);
    const head = NB.el("div", "quest-head");
    head.append(
      NB.el("h2", "quest-title", done ? "⭐ Quest finished!" : "⭐ Today's quest"),
      NB.el("p", "quest-note", done ? "Extra 🎁 in your park!" : `Play all 3: +${QUEST_PRESENTS} 🎁`)
    );
    quest.appendChild(head);
    const steps = NB.el("div", "quest-steps");
    daily.quest.forEach((id) => {
      const info = NB.GAMES.find((game) => game.id === id);
      const ticked = daily.done.includes(id);
      const step = button(
        `quest-step${ticked ? " is-ticked" : ""}`,
        null,
        () => {
          NB.audio();
          NB.sfx.tap();
          NB.openGame(id);
        },
        `${info.title}${ticked ? ", finished" : ""}`
      );
      step.style.setProperty("--card-color", info.color);
      step.append(NB.el("span", "quest-mark", ticked ? "✓" : "▶"), NB.el("span", "", info.title));
      steps.appendChild(step);
    });
    quest.appendChild(steps);

    const park = button(`park-button${gifts ? " has-gifts" : ""}`, null, () => NB.openPark(), gifts ? `My Park, ${gifts} presents to open` : "My Park");
    const friends = NB.parkFriends();
    park.append(
      NB.el("span", "park-button-art", friends.length ? friends.slice(-3).map((friend) => friend.e).join("") : "🌳🎡🌷"),
      NB.el("span", "park-button-title", "My Park"),
      NB.el("span", "park-button-sub", gifts ? `${gifts} 🎁 to open!` : "Play a game to get a 🎁")
    );
    questSlot.append(quest, park);
  }

  NB.renderRewards = () => {
    refreshDay();
    renderTreats();
    renderQuest();
  };

  /* ------------------------------------------------------------------ results card */

  const resultRewards = document.querySelector("#resultRewards");

  /** Shows what the round earned; returns the line to say after the stars. */
  NB.showResultRewards = (out, trophyTitle) => {
    resultRewards.innerHTML = "";
    const chip = (text, className = "") => resultRewards.appendChild(NB.el("p", `reward-chip ${className}`.trim(), text));
    const { treat, daily } = rewards;
    const { icon, label, speech } = splitTreat(treat.treat);
    const left = treat.target - daily.stars;
    const jarOpen = treat.enabled && !daily.claimed;
    const lines = [];

    if (jarOpen && left <= 0) {
      chip(`${icon} You earned ${label}! Go show a grown-up!`, "is-treat is-won");
      if (out.reachedGoal) lines.push(`You did it! You earned ${speech}! Go show a grown-up!`);
    }
    if (trophyTitle) {
      chip(`🏆 Gold trophy: ${trophyTitle}!`, "is-trophy");
      lines.push("You won a gold trophy!");
    }
    out.friends.forEach((friend) => {
      chip(`${friend.e} A ${friend.name} moved into your park!`.replace("A owl", "An owl").replace("A elephant", "An elephant"), "is-friend");
    });
    if (out.friends.length) lines.push("A new friend moved into your park!");
    if (out.questDone) {
      chip(`⭐ Quest finished! +${QUEST_PRESENTS} extra 🎁`, "is-quest");
      lines.push("You finished today's quest!");
    } else if (out.questTick) {
      chip(`⭐ Quest: ${daily.done.length} of 3 done`, "is-quest");
    }
    if (jarOpen && left > 0 && out.stars) {
      chip(out.capped ? `${icon} ${daily.stars} / ${treat.target} ⭐ · Try a different game to fill your jar!` : `${icon} ${daily.stars} / ${treat.target} ⭐ · ${starWord(left)} to ${label}!`, "is-treat");
      if (!lines.length) lines.push(out.capped ? "Try a different game to fill your treat jar!" : `${starWord(left)} to ${speech}!`);
    }
    if (out.gifts) chip(`🎁 +${out.gifts} ${out.gifts === 1 ? "present" : "presents"} for your park!`, "is-gift");
    return lines.slice(0, 2).join(" ");
  };

  /* ------------------------------------------------------------------ grown-ups */

  const TARGETS = [6, 9, 12, 15, 18];
  const TREATS = ["🍬 1 candy", "📺 10 min cartoons", "🛝 Trip to the park", "🍦 Ice cream", "📖 Extra story"];

  function openGrownups() {
    let open = false; // unlocked with the PIN, for this visit only
    let message = "";
    const overlay = NB.el("div", "overlay is-open");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Grown-ups");
    const card = NB.el("div", "overlay-card scroll-area grown-card");
    overlay.appendChild(card);
    app.appendChild(overlay);

    const close = () => {
      overlay.remove();
      NB.renderRewards();
      NB.renderFriendBand();
    };
    const save = (text = "") => {
      message = text;
      NB.saveProgress();
      draw();
    };

    function unlock(turnOn) {
      const { treat } = rewards;
      const spelling = treat.pin ? null : spellingGoal();
      const pin = treat.pin || spelling?.pin || "";
      askPin({
        mode: pin ? "verify" : "create",
        pin,
        title: pin ? "Grown-up PIN" : "Choose a 4-digit PIN",
        subtitle: spelling ? "Use the same PIN as Happy Spelling." : pin ? "Enter your 4-digit PIN." : "Only grown-ups can change the treat or mark it as given.",
        onSuccess: (value) => {
          treat.pin = value;
          if (turnOn) treat.enabled = true;
          open = true;
          save(turnOn ? "The treat jar is on." : "");
        },
      });
    }

    function chips(values, current, format, onPick) {
      const row = NB.el("div", "grown-chips");
      values.forEach((value) => row.appendChild(button(`grown-chip${value === current ? " is-on" : ""}`, format(value), () => onPick(value))));
      return row;
    }

    function draw() {
      refreshDay();
      const { treat, daily } = rewards;
      const { icon, label } = splitTreat(treat.treat);
      const reached = daily.stars >= treat.target;
      const status = `Today: ⭐ ${daily.stars} / ${treat.target}${daily.claimed ? " · Treat given ✓" : reached ? " · Ready for the treat!" : ""}`;
      card.innerHTML = "";
      card.append(NB.el("h2", "", "Grown-ups"), NB.el("h3", "grown-heading", "🍬 Daily treat jar"));
      card.appendChild(
        NB.el("p", "grown-note", `Set a daily star goal for a real-life treat. A game gives 1 to 3 ⭐ and counts ${MAX_PLAYS} times a day, so she tries different games. The jar empties at midnight, but a treat she earned is kept until you give it.`)
      );
      if (spellingGoal()?.enabled) card.appendChild(NB.el("p", "grown-note is-warn", "Happy Spelling has its own jar. With both on, she can earn two treats a day."));

      if (!open) {
        card.appendChild(NB.el("p", "grown-status", `${treat.enabled ? "On" : "Off"} · ${icon} ${label} · ${treat.target} ⭐ a day`));
        if (treat.enabled) card.appendChild(NB.el("p", "grown-status", status));
        card.appendChild(button("big-button next", treat.enabled ? "🔐 Enter PIN to edit" : "🔐 Set up and turn on", () => unlock(!treat.enabled)));
      } else {
        card.appendChild(
          chips([false, true], treat.enabled, (on) => (on ? "On" : "Off"), (on) => {
            treat.enabled = on;
            save();
          })
        );
        const row = NB.el("div", "grown-target");
        const step = (by) => () => {
          treat.target = clampTarget(treat.target + by);
          save();
        };
        row.append(button("grown-chip", "−", step(-1), "One star fewer"), NB.el("strong", "", `⭐ ${treat.target} a day`), button("grown-chip", "+", step(1), "One star more"));
        card.append(
          row,
          chips(TARGETS, treat.target, (n) => `${n} ⭐`, (n) => {
            treat.target = n;
            save();
          })
        );
        const field = NB.el("label", "grown-field", "The treat");
        const input = NB.el("input", "grown-input");
        input.type = "text";
        input.maxLength = 40;
        input.autocomplete = "off";
        input.value = treat.treat;
        input.addEventListener("input", () => {
          treat.treat = input.value.trim() || DEFAULT_TREAT.treat;
          NB.saveProgress();
        });
        field.appendChild(input);
        card.append(
          field,
          chips(TREATS, treat.treat, (text) => text, (text) => {
            treat.treat = text;
            save();
          }),
          NB.el("p", "grown-status", status)
        );
        const plays = Object.entries(daily.plays).map(([id, count]) => `${NB.GAMES.find((game) => game.id === id)?.title || id} ${count}/${MAX_PLAYS}`);
        if (plays.length) card.appendChild(NB.el("p", "grown-note", `Counted today: ${plays.join(" · ")}`));
        const actions = NB.el("div", "grown-chips");
        if (treat.enabled && reached && !daily.claimed) {
          actions.appendChild(button("grown-chip is-good", "Treat given ✓", () => {
            daily.claimed = true;
            save("Marked as given.");
          }));
        }
        if (daily.claimed) {
          actions.appendChild(button("grown-chip", "Undo treat given", () => {
            daily.claimed = false;
            save();
          }));
        }
        actions.appendChild(button("grown-chip", "🔑 Change PIN", () =>
          askPin({
            mode: "create",
            title: "Choose a new 4-digit PIN",
            subtitle: "Only grown-ups should know it.",
            onSuccess: (value) => {
              treat.pin = value;
              save("PIN changed.");
            },
          })
        ));
        card.appendChild(actions);
      }
      if (message) card.appendChild(NB.el("p", "grown-message", message));
      card.append(
        NB.el("h3", "grown-heading", "🐶 Friends"),
        button("plain-button", "✏️ Rename the friends", () => {
          NB.renameFriends();
          NB.renderFriendBand();
        }),
        button("plain-button", "Done", close)
      );
    }
    draw();
  }

  /* Press and hold for 2 seconds, so little fingers don't wander in. */
  const holdButton = document.querySelector("#grownButton");
  let holdTimer = 0;
  let held = false;
  const startHold = () => {
    if (holdTimer) return;
    held = false;
    holdButton.classList.add("is-holding");
    holdTimer = window.setTimeout(() => {
      held = true;
      endHold();
      NB.stopSpeaking();
      openGrownups();
    }, 2000);
  };
  const endHold = () => {
    window.clearTimeout(holdTimer);
    holdTimer = 0;
    holdButton.classList.remove("is-holding");
  };
  holdButton.addEventListener("pointerdown", startHold);
  ["pointerup", "pointerleave", "pointercancel"].forEach((type) => holdButton.addEventListener(type, endHold));
  holdButton.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") startHold();
  });
  holdButton.addEventListener("keyup", endHold);
  holdButton.addEventListener("blur", endHold);
  holdButton.addEventListener("contextmenu", (event) => event.preventDefault());
  holdButton.addEventListener("click", () => {
    if (!held) NB.toast("Grown-ups: press and hold for 2 seconds.", 1800);
  });

  /* The day can change while the page stays open on a tablet. */
  const checkDay = () => {
    if (!document.hidden && refreshDay() && document.body.dataset.screen === "home") NB.renderRewards();
  };
  document.addEventListener("visibilitychange", checkDay);
  window.setInterval(checkDay, 60000);
})();
