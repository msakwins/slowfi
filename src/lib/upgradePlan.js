// ─────────────────────────────────────────────────────────────────────────────
// Faire évoluer le PC : trois scénarios (petit budget, équilibré, complet)
// pour un usage, avec seulement des pièces qui tiendront plusieurs années.
//
// Règles de durée :
// - génération actuelle seulement (catalogue de gpuPicks.js) ;
// - jeux : 12 Go de mémoire vidéo au moins ;
// - équilibre : pas de carte que le processeur ne saurait pas alimenter ;
// - jeux : la carte doit dépasser de 30 % le niveau demandé, la marge qui
//   la garde utile quelques années ;
// - PC trop ancien (DDR3, 4 threads ou moins) : pas de petite évolution,
//   seulement le scénario complet ;
// - processeur trop ancien pour durer : pas de scénario équilibré.
// Ce que l'analyse ne lit pas (alimentation, boîtier) reste à vérifier.
// ─────────────────────────────────────────────────────────────────────────────

import { gpuScore } from "./goals.js";
import { GPU_CATALOG, gpuChecks, pcieGen, cardName, worstState } from "./gpuPicks.js";

/** Niveau de carte demandé par usage (même échelle que gpuScore). */
const NEED = { office: 0, gaming1080: 22, gaming1440: 40 };
/** Mémoire conseillée par usage, en Go. */
const RAM_NEED = { office: 16, gaming1080: 16, gaming1440: 32 };

// Budgets indicatifs, décembre 2026.
const PRICES = {
  "ddr4-16": [30, 50],
  "ddr4-32": [55, 85],
  "ddr5-16": [45, 70],
  "ddr5-32": [75, 110],
  b550: [90, 130],
  cpu: [200, 240],
  board: [130, 180],
  ram: [75, 110],
  cooler: [25, 40],
};
const PLATFORM = { cpu: "Ryzen 5 9600X", board: "B650", ram: "32 Go DDR5" };

/**
 * Plus forte carte que le processeur peut alimenter (échelle de gpuScore),
 * d'après sa génération. Inconnu : milieu de gamme.
 */
export function cpuCap(name) {
  const n = name ?? "";
  let m = n.match(/\bi[3579]-(\d{4,5})/i);
  if (m) {
    const gen = m[1].length === 5 ? Number(m[1].slice(0, 2)) : Number(m[1][0]);
    return gen <= 9 ? 25 : gen <= 11 ? 45 : gen === 12 ? 70 : 100;
  }
  if (/core\s*\(?tm\)?\s*ultra|core ultra/i.test(n)) return 100;
  m = n.match(/ryzen\s*\d\s*(?:pro\s*)?(\d)\d{3}/i);
  if (m) {
    const s = Number(m[1]);
    return s <= 2 ? 25 : s <= 4 ? 45 : s <= 6 ? 70 : 100;
  }
  return 45;
}

/** PC trop ancien pour qu'une petite évolution dure. */
function deadEnd(pc) {
  const type = (pc.memory ?? []).find((m) => m.type)?.type;
  return (
    /ddr[23]\b/i.test(type ?? "") ||
    (pc.cpu?.threads != null && pc.cpu.threads <= 4)
  );
}

/** Années d'usage estimées pour une carte, d'après sa marge sur l'usage. */
export function yearsFor(card, usage) {
  const need = NEED[usage];
  if (!need) return null;
  const r = (gpuScore(card.model) ?? 0) / need;
  let y = Math.max(2, Math.min(6, Math.round(2 + (r - 1) * 5)));
  if (usage === "gaming1440" && card.vram < 16) y = Math.min(y, 3);
  return y;
}

/** Carte mère B550 possible : B450/X470/B350/X370 avec Ryzen 3000 ou 5000. */
function b550Fits(pc) {
  return (
    /\b[BX][34][57]0/i.test(pc.board ?? "") &&
    /ryzen\s*\d\s*[35]\d{3}(?!G)/i.test(pc.cpu?.name ?? "")
  );
}

const sum = (items) =>
  items.reduce(
    (t, i) => (i.price ? [t[0] + i.price[0], t[1] + i.price[1]] : t),
    [0, 0],
  );

/**
 * Carte qui tient : génération actuelle, 12 Go et plus, 30 % au-dessus du
 * besoin, à la portée du processeur, un vrai gain, rien de bloquant ; sur
 * PCIe 3.0, une carte x16, sauf si la carte mère peut passer en B550.
 */
function lastingCards(pc, usage, maxPrice, lang) {
  const need = NEED[usage];
  const current = gpuScore(pc.gpu) ?? 0;
  const cap = cpuCap(pc.cpu?.name);
  const gen = pcieGen(pc.board);
  return GPU_CATALOG.map((c) => {
    const score = gpuScore(c.model) ?? 0;
    const checks = gpuChecks(c, pc, lang);
    return { ...c, score, checks, state: worstState(checks) };
  }).filter(
    (c) =>
      c.vram >= 12 &&
      c.score >= need * 1.3 &&
      c.score <= cap * 1.1 &&
      c.score >= current * 1.5 &&
      c.price[1] <= maxPrice &&
      c.state !== "block" &&
      (gen !== 3 || (c.lanes === 16 && !c.rebar) || b550Fits(pc)),
  );
}

function cardItem(c, pc, usage, lang) {
  const en = lang === "en";
  const current = gpuScore(pc.gpu);
  const g = current ? Math.round((c.score / current) * 10) / 10 : null;
  return {
    slot: "gpu",
    from: pc.gpu ?? null,
    to: cardName(c, lang),
    query: cardName(c),
    price: c.price,
    gain: g ? `×${g.toLocaleString(en ? "en-GB" : "fr-FR")}` : null,
    checks: c.checks.filter((x) => x.state !== "ok"),
    years: yearsFor(c, usage),
  };
}

/** Mémoire à ajouter pour l'usage, ou null. */
function memoryItem(pc, usage, perf, lang) {
  const en = lang === "en";
  const sticks = (pc.memory ?? []).filter((m) => m.capacity);
  if (!sticks.length) return null;
  const total = Math.round(sticks.reduce((t, m) => t + m.capacity, 0) / 1024 ** 3);
  const target = Math.max(RAM_NEED[usage], perf.some((x) => x.id === "memory-more") ? 16 : 0);
  if (total >= target) return null;
  const type = (sticks[0].type ?? "DDR4").toUpperCase();
  const so = sticks[0].formFactor === "SO-DIMM";
  return {
    slot: "memory",
    from: `${total} ${en ? "GB" : "Go"} ${type}`,
    to: `${target} ${en ? "GB" : "Go"} ${type}`,
    query: [`kit 2x${target / 2} Go`, type, so && "SO-DIMM"].filter(Boolean).join(" "),
    price: PRICES[`${type.toLowerCase()}-${target}`] ?? null,
  };
}

/** Processeur plus rapide sur la même carte mère, repris d'upgrades.js. */
function cpuItem(pc, perf) {
  const p = perf.find((x) => x.id === "cpu");
  if (!p) return null;
  return {
    slot: "cpu",
    from: pc.cpu?.name ?? null,
    to: p.query,
    query: p.query,
    price: p.price ?? null,
  };
}

/** SSD pour Windows (disque dur, ou petit SSD plein), repris d'upgrades.js. */
function diskItem(perf) {
  const p = perf.find((x) => x.id === "system-ssd" || x.id === "system-bigger");
  if (!p) return null;
  return {
    slot: "ssd",
    from: null,
    to: p.title.replace(/^[^:]+:\s*/, ""),
    query: p.query,
    price: p.price,
  };
}

/**
 * @param {{ gpu?:string|null, cpu?:{name:string|null, threads:number|null}|null,
 *   memory?:object[], board?:string|null, firmware?:"uefi"|"bios"|null,
 *   laptop?:boolean }} pc
 * @param {"office"|"gaming1080"|"gaming1440"} usage
 * @param {object[]} perf  suggestions de performance (upgrades.js)
 * @param {"fr"|"en"} [lang]
 * @returns {{ id:"small"|"balanced"|"complete", items:object[], total:[number,number],
 *   years:number|null, empty:"none"|"old"|"cpu"|"laptop"|null }[]}
 */
export function upgradePlan(pc, usage, perf = [], lang = "fr") {
  const en = lang === "en";
  const gaming = usage !== "office";
  const old = deadEnd(pc);
  const out = [];

  // Petit budget : mémoire, SSD, et pour la 1080p une carte d'entrée de
  // gamme qui tient (12 Go, x16 sur PCIe 3.0).
  {
    const items = [];
    if (!old || pc.laptop) {
      const ssd = diskItem(perf);
      const ram = memoryItem(pc, usage, perf, lang);
      if (ssd) items.push(ssd);
      if (ram) items.push(ram);
      if (gaming && !pc.laptop && !old) {
        const [card] = lastingCards(pc, usage, 320, lang);
        if (card) items.push(cardItem(card, pc, usage, lang));
      }
    }
    const card = items.find((i) => i.slot === "gpu");
    out.push({
      id: "small",
      items,
      total: sum(items),
      years: card?.years ?? null,
      empty: items.length ? null : old ? "old" : "none",
    });
  }

  // Équilibré : la carte qui tient, la carte mère si le port la freine, la
  // mémoire si elle manque. Seulement si le processeur tiendra lui aussi.
  if (!pc.laptop && gaming) {
    const lasting = cpuCap(pc.cpu?.name) >= 45 && (pc.cpu?.threads ?? 8) >= 8;
    const items = [];
    let card = null;
    if (lasting && !old) {
      [card] = lastingCards(pc, usage, 900, lang);
      if (card) {
        items.push(cardItem(card, pc, usage, lang));
        if (pcieGen(pc.board) === 3 && (card.lanes === 8 || card.rebar))
          items.push({
            slot: "board",
            from: pc.board,
            to: "B550",
            query: "carte mère B550",
            price: PRICES.b550,
          });
        const ram = memoryItem(pc, usage, perf, lang);
        if (ram) items.push(ram);
      }
    }
    out.push({
      id: "balanced",
      items,
      total: sum(items),
      years: items.length ? cardItem(card, pc, usage, lang).years : null,
      // Rien : la carte actuelle suffit, sinon c'est le processeur qui bloque.
      empty: items.length
        ? null
        : (gpuScore(pc.gpu) ?? 0) >= NEED[usage] * 1.3
          ? "none"
          : "cpu",
    });
  }

  // Complet : plateforme actuelle (processeur, carte mère, DDR5), et la
  // carte qui tient si l'actuelle ne suffit pas.
  if (!pc.laptop) {
    const items = [
      { slot: "cpu", from: pc.cpu?.name?.replace(/\(R\)|\(TM\)|CPU|@.*$/gi, "").replace(/\s+/g, " ").trim() ?? null, to: PLATFORM.cpu, query: PLATFORM.cpu, price: PRICES.cpu },
      { slot: "board", from: pc.board ?? null, to: PLATFORM.board, query: `carte mère ${PLATFORM.board}`, price: PRICES.board },
      { slot: "memory", from: null, to: en ? "32 GB DDR5" : PLATFORM.ram, query: "kit 2x16 Go DDR5 6000", price: PRICES.ram },
      { slot: "cooler", from: null, to: "AM5", query: "ventirad AM5", price: PRICES.cooler },
    ];
    let years = null;
    if (gaming) {
      // Plateforme neuve : le processeur ne limite plus.
      const strong = { ...pc, cpu: { name: PLATFORM.cpu, threads: 12 }, board: PLATFORM.board, firmware: "uefi" };
      const cards = lastingCards(strong, usage, 900, lang);
      const card = cards[0];
      if (card) {
        const it = cardItem(card, pc, usage, lang);
        items.unshift(it);
        years = it.years;
      }
    }
    out.push({ id: "complete", items, total: sum(items), years, empty: null });
  }

  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Curseur « Performances visées » : des paliers calculés pour ce PC.
// - Essentiel : SSD et mémoire, ce qui accélère le quotidien ;
// - ×2, ×3 : la configuration la moins chère qui double ou triple le niveau
//   de la carte graphique actuelle, avec des pièces qui tiennent (12 Go et
//   plus, assez de marge pour la 1080p, à la portée du processeur — sinon
//   avec une plateforme neuve) ;
// - Max : la configuration la plus puissante du catalogue.
// Un palier impossible, ou identique au précédent, n'apparaît pas.
// ─────────────────────────────────────────────────────────────────────────────

const PLATFORMS = {
  moderate: { cpu: "Ryzen 5 9600X", board: "B650", price: { cpu: [200, 240], board: [130, 180] } },
  high: { cpu: "Ryzen 7 9800X3D", board: "B850", price: { cpu: [450, 500], board: [180, 230] } },
};

/** Ce qu'une carte permet : 4K, 1440p, 1080p. */
function unlocks(score) {
  return score >= 60 ? "4k" : score >= NEED.gaming1440 * 1.3 ? "1440" : "1080";
}

function platformItems(pc, level, lang) {
  const en = lang === "en";
  const p = PLATFORMS[level];
  return [
    { slot: "cpu", from: pc.cpu?.name?.replace(/\(R\)|\(TM\)|CPU|@.*$/gi, "").replace(/\s+/g, " ").trim() ?? null, to: p.cpu, query: p.cpu, price: p.price.cpu },
    { slot: "board", from: pc.board ?? null, to: p.board, query: `carte mère ${p.board}`, price: p.price.board },
    { slot: "memory", from: null, to: en ? "32 GB DDR5" : PLATFORM.ram, query: "kit 2x16 Go DDR5 6000", price: PRICES.ram },
    { slot: "cooler", from: null, to: "AM5", query: "ventirad AM5", price: PRICES.cooler },
  ];
}

/** Toutes les configurations possibles pour une carte : seule, ou avec une plateforme. */
function configsFor(card, pc, lang) {
  const out = [];
  const cap = cpuCap(pc.cpu?.name);
  const gen = pcieGen(pc.board);
  const checks = gpuChecks(card, pc, lang);
  const blocked = worstState(checks) === "block";
  const lasting =
    !deadEnd(pc) && cap >= 45 && (pc.cpu?.threads ?? 8) >= 8;
  // Carte seule, si le processeur suit.
  if (lasting && !blocked && card.score <= cap * 1.1) {
    const items = [cardItem({ ...card, checks }, pc, "gaming1080", lang)];
    const slotOk = gen !== 3 || (card.lanes === 16 && !card.rebar);
    if (!slotOk && b550Fits(pc))
      items.push({ slot: "board", from: pc.board, to: "B550", query: "carte mère B550", price: PRICES.b550 });
    if (slotOk || b550Fits(pc)) out.push(items);
  }
  // Avec une plateforme neuve : le processeur ne limite plus.
  const level = card.score >= 60 ? "high" : "moderate";
  const strong = { ...pc, cpu: { name: PLATFORMS[level].cpu, threads: 12 }, board: PLATFORMS[level].board, firmware: "uefi" };
  const sc = gpuChecks(card, strong, lang);
  out.push([cardItem({ ...card, checks: sc }, pc, "gaming1080", lang), ...platformItems(pc, level, lang)]);
  return out;
}

/**
 * @param {object} pc  comme upgradePlan
 * @param {object[]} perf  suggestions de performance (upgrades.js)
 * @param {"fr"|"en"} [lang]
 * @returns {{ id:string, label:string, mult:number|null, items:object[],
 *   total:[number,number], unlocks:"1080"|"1440"|"4k"|null, years:number|null,
 *   options?: object[] }[]}
 *   options : jusqu'à trois configurations du palier (même forme), la
 *   première étant celle du palier
 */
export function performanceLevels(pc, perf = [], lang = "fr") {
  const levels = [];

  // Essentiel.
  {
    const items = [];
    const ssd = diskItem(perf);
    const ram = memoryItem(pc, "office", perf, lang);
    const cpu = cpuItem(pc, perf);
    if (ssd) items.push(ssd);
    if (ram) items.push(ram);
    if (cpu) items.push(cpu);
    levels.push({ id: "essential", label: null, mult: null, items, total: sum(items), unlocks: null, years: null });
  }
  if (pc.laptop) return levels;

  const current = gpuScore(pc.gpu);
  const base = current && current >= 8 ? current : null;
  const floor = NEED.gaming1080 * 1.3;
  const cards = GPU_CATALOG.map((c) => ({ ...c, score: gpuScore(c.model) ?? 0 })).filter(
    (c) => c.vram >= 12 && c.score >= floor,
  );
  const top = Math.max(...cards.map((c) => c.score));
  // Une configuration par carte : la moins chère de celles qui marchent sur
  // ce PC (carte seule, ou avec la plateforme qu'il lui faut).
  const build = (c) => {
    const best = configsFor(c, pc, lang)
      .map((items) => ({ items, total: sum(items) }))
      .sort((a, b) => a.total[0] - b.total[0])[0];
    if (!best) return null;
    const u = unlocks(c.score);
    return {
      ...best,
      score: c.score,
      mult: base ? Math.round((c.score / base) * 10) / 10 : null,
      unlocks: u,
      years: yearsFor({ model: c.model, vram: c.vram }, u === "1080" ? "gaming1080" : "gaming1440"),
    };
  };
  // Un palier : jusqu'à trois options, chacune avec une autre carte, de la
  // moins chère à la plus chère, toutes au même palier que la première (même
  // multiple entier, ou même définition sans carte connue). La carte de Max
  // reste à Max.
  const level = (id, label, target) => {
    const all = cards
      .filter((c) => c.score >= target)
      .map(build)
      .filter(Boolean)
      .sort((a, b) => a.total[0] - b.total[0]);
    const first = all[0];
    if (!first) return null;
    const same = (o) =>
      base ? Math.floor(o.mult) === Math.floor(first.mult) : o.unlocks === first.unlocks;
    const options = all
      .filter((o) => o === first || (same(o) && (id === "max" || o.score < top)))
      .slice(0, 3)
      .map(({ score, ...o }) => o);
    return { id, label, ...options[0], options };
  };

  // Deux paliers avant Max, chacun avec une autre carte : le gain réel,
  // arrondi à l'entier inférieur (×2, ×3…) ; sans carte dédiée connue, la
  // 1080p puis la 1440p.
  const seen = (l) => levels.some((x) => x.items[0]?.to === l.items[0]?.to);
  if (base) {
    let target = Math.max(base * 2, floor);
    while (levels.length < 3) {
      const l = level("", "", target);
      if (!l) break;
      if (!seen(l)) {
        const m = Math.floor(l.mult);
        levels.push({ ...l, id: `x${m}`, label: `×${m}` });
      }
      // Palier suivant : le multiple entier d'après.
      target = Math.max(base * (Math.floor(l.mult) + 1), target + 1);
    }
  } else {
    for (const [id, label, target] of [
      ["p1080", "1080p", floor],
      ["p1440", "1440p", NEED.gaming1440 * 1.3],
    ]) {
      const l = level(id, label, target);
      if (l && !seen(l)) levels.push(l);
    }
  }
  // Max : la carte la plus puissante, avec ce qu'il faut autour.
  const max = level("max", "Max", top);
  if (max) {
    // Max remplace un palier qui serait déjà la carte la plus puissante.
    const i = levels.findIndex((x) => x.items[0]?.to === max.items[0]?.to);
    if (i > 0) levels.splice(i, 1);
    levels.push(max);
  }
  return levels;
}
