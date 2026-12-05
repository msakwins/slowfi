// ─────────────────────────────────────────────────────────────────────────────
// Compatibilité des pièces : entre les pièces choisies sur la page
// « Évolution » et celles qu'on garde, et pour un composant saisi à la main
// (nom ou lien de produit).
//
// Règles :
// - processeur et carte mère : même support (AM4, AM5, LGA 1700…) ;
// - carte mère et mémoire : AM5 et LGA 1851 en DDR5, AM4 et Intel plus ancien
//   en DDR4, LGA 1700 selon le modèle ;
// - ventirad : nouveau support, fixation à vérifier ;
// - carte graphique : démarrage UEFI, port PCIe, processeur assez rapide
//   (gpuChecks) ; alimentation et longueur restent à vérifier.
// Chaque ligne : { id, state: ok|check|warn|block, label, add? } ; add est
// l'emplacement à ajouter au choix pour corriger.
// ─────────────────────────────────────────────────────────────────────────────

import { gpuScore } from "./goals.js";
import { GPU_CATALOG, cardName, pcieGen } from "./gpuPicks.js";
import { cpuCap } from "./upgradePlan.js";
import { shopLinks, AMAZON_TAG } from "./shopLinks.js";

/** Chipset d'un nom de carte mère : « ROG STRIX B550-F » → « B550 ». */
export function chipOf(board) {
  const m = (board ?? "").match(/(?:^|[^A-Z0-9])([ABHXZQ])(\d{3})[EM]?(?![0-9])/i);
  return m ? `${m[1].toUpperCase()}${m[2]}` : null;
}

/** Support d'un chipset, ou null. */
export function boardSocket(board) {
  const chip = chipOf(board);
  if (!chip) return null;
  const letter = chip[0];
  const [h, t] = [Number(chip[1]), Number(chip[2])];
  // AMD : A et X, et les B en x40 / x50 (B350 à B850) ; B250 est Intel.
  const amd =
    letter === "A" || letter === "X" || (letter === "B" && (t === 4 || t === 5) && h >= 3);
  if (amd) return h >= 3 && h <= 5 ? "AM4" : h === 6 || h === 8 ? "AM5" : null;
  if (h <= 3) return "LGA 1151";
  if (h <= 5) return "LGA 1200";
  if (h <= 7) return "LGA 1700";
  if (h === 8) return "LGA 1851";
  return null;
}

/** Support d'un processeur d'après son nom, ou null. */
export function cpuSocket(name) {
  const n = name ?? "";
  let m = n.match(/ryzen\s*\d\s*(?:pro\s*)?(\d)\d{3}(?!\d)\s*([a-z0-9]*)/i);
  if (m) {
    // Portables (U, H, HS…) : soudés.
    if (/^(u|h|hs|hx)$/i.test(m[2])) return null;
    const s = Number(m[1]);
    return s >= 1 && s <= 5 ? "AM4" : s >= 7 ? "AM5" : null;
  }
  if (/core\s*(?:\(tm\)\s*)?ultra\s*[579]\s*2\d{2}/i.test(n)) return "LGA 1851";
  m = n.match(/\bi[3579][\s-]*(\d{4,5})/i);
  if (m) {
    const gen = m[1].length === 5 ? Number(m[1].slice(0, 2)) : Number(m[1][0]);
    if (gen >= 6 && gen <= 9) return "LGA 1151";
    if (gen === 10 || gen === 11) return "LGA 1200";
    if (gen >= 12 && gen <= 14) return "LGA 1700";
  }
  return null;
}

/** Mémoire qu'un support accepte ; null : selon le modèle ou inconnu. */
export function memoryFor(socket) {
  if (socket === "AM5" || socket === "LGA 1851") return "DDR5";
  if (socket === "AM4" || socket === "LGA 1200" || socket === "LGA 1151") return "DDR4";
  return null;
}

/** Nom court d'un processeur : « AMD Ryzen 5 3600 6-Core Processor » → « Ryzen 5 3600 ». */
export function shortCpu(name) {
  if (!name) return null;
  return name
    .replace(/\(R\)|\(TM\)|CPU|@.*$/gi, "")
    .replace(/\d+(?:th|rd|nd|st) Gen\s*/i, "")
    .replace(/\d+-Core Processor/i, "")
    .replace(/^\s*(AMD|Intel)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

const memType = (pc) =>
  ((pc.memory ?? []).find((m) => m.type)?.type ?? null)?.toUpperCase() ?? null;

/** Ryzen 5000 sur une carte AM4 de première ou deuxième génération. */
const needsBios = (cpu, board) =>
  /ryzen\s*\d\s*5\d{3}/i.test(cpu ?? "") && /^[BX][34][57]0$/.test(chipOf(board) ?? "");

/** Nom court d'une carte : « Radeon RX 9070 » → « RX 9070 ». */
const core = (model) => model.replace(/^(GeForce|Radeon|Intel)\s+/i, "");

/** Carte du catalogue d'après un nom (le plus long modèle d'abord). */
function catalogCard(text) {
  const t = text.toLowerCase();
  return (
    [...GPU_CATALOG]
      .sort((a, b) => core(b.model).length - core(a.model).length)
      .find((c) => {
        const re = new RegExp(
          `\\b${core(c.model).toLowerCase().split(" ").join("[\\s-]*")}(?![\\s-]*(?:ti|xt|super)\\b)`,
        );
        return re.test(t);
      }) ?? null
  );
}

/** « la RTX 5080 », « l'Arc B580 ». */
const laCarte = (model) => (/^[aeiou]/i.test(model) ? `l'${model}` : `la ${model}`);
/** Majuscule en début de phrase. */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Millimètres en centimètres : 245 → « 24,5 ». */
const cm = (mm, en) => (mm / 10).toLocaleString(en ? "en-GB" : "fr-FR");

/** Version PCIe du port graphique : les cartes E et X870, Z690 à Z890 en 5.0. */
function slotGen(board) {
  const b = board ?? "";
  if (/(?:^|[^A-Z0-9])(?:[BX]\d{3}E|X870|Z[6-8]90)(?![0-9])/i.test(b)) return 5;
  return pcieGen(b);
}
/** Version PCIe d'une carte : Arc B en 4.0, RTX 50 et RX 9000 en 5.0. */
const cardGen = (model) => (/arc/i.test(model) ? 4 : /rtx\s*50|rx\s*90/i.test(model) ? 5 : null);
/** Débit d'une ligne PCIe, en Go/s, par version. */
const LANE = { 3: 0.985, 4: 1.969, 5: 3.938 };
/** Supports qui gardent les mêmes trous de fixation. */
const MOUNTS = [["AM4", "AM5"], ["LGA 1151", "LGA 1200"], ["LGA 1700", "LGA 1851"]];
const sameMount = (a, b) => MOUNTS.some((g) => g.includes(a) && g.includes(b));
/** Gain d'une carte freinée par un processeur : « ×1,8 », ou null. */
function gainWith(model, cpu, base, en) {
  const b = gpuScore(base);
  if (!b || b < 8) return null;
  const g = Math.floor((Math.min(gpuScore(model) ?? 0, cpu ? cpuCap(cpu) : 100) / b) * 10) / 10;
  return `×${g.toLocaleString(en ? "en-GB" : "fr-FR")}`;
}
const vendor = (model) => (/rtx|gtx|geforce/i.test(model) ? "NVIDIA" : /arc/i.test(model) ? "Intel" : "AMD");

/**
 * Points d'une carte graphique sur un PC. Les phrases nomment les pièces par
 * ce qu'elles sont (le processeur, la carte mère), avec « actuel » pour ce
 * que le PC a déjà et « sélectionné » pour ce qui est choisi.
 * @param {object|null} card  carte du catalogue, ou null (carte inconnue)
 * @param {string} model  nom de la carte
 * @param {{ cpu:string|null, newCpu:boolean, base:string|null, board:string|null, newBoard:boolean, firmware:string|null }} on
 *   cpu : processeur gardé ou choisi ; base : carte actuelle
 * @param {(slot:string)=>string|undefined} add  emplacement à proposer
 */
function cardLines(card, model, on, en, add = () => undefined) {
  const out = [];
  const gen = slotGen(on.board);
  const cg = cardGen(model);
  const board = en
    ? on.newBoard ? "the selected motherboard" : "the current motherboard"
    : on.newBoard ? "la carte mère sélectionnée" : "la carte mère actuelle";
  if (gen && card && cg) {
    const slow = gen === 3 && (card.lanes === 8 || card.rebar);
    const native = gen >= cg;
    out.push({
      id: "pcie",
      state: slow ? "warn" : "ok",
      title: en ? "Graphics card connection" : "Branchement de la carte graphique",
      fact: slow
        ? en
          ? `The selected graphics card will be slowed down by ${board}`
          : `La carte graphique sélectionnée sera ralentie par ${board}`
        : en
          ? `The selected graphics card will run at ${native ? "" : "almost "}full speed on ${board}`
          : `La carte graphique sélectionnée fonctionnera ${native ? "" : "presque "}à pleine vitesse sur ${board}`,
      add: slow ? add("board") : undefined,
    });
  }
  const score = gpuScore(model) ?? 0;
  if (on.cpu && score > cpuCap(on.cpu) * 1.1) {
    const now = gainWith(model, on.cpu, on.base, en);
    const full = gainWith(model, null, on.base, en);
    const cpu = en
      ? on.newCpu ? "The selected processor" : "The current processor"
      : on.newCpu ? "Le processeur sélectionné" : "Le processeur actuel";
    const nums = now && full ? (en ? ` (${now} instead of ${full})` : ` (${now} au lieu de ${full})`) : "";
    out.push({
      id: "cpu",
      state: "warn",
      title: en ? "Processor and graphics card" : "Processeur et carte graphique",
      fact: en
        ? `${cpu} will slow down the selected graphics card${nums}`
        : `${cpu} ralentira la carte graphique sélectionnée${nums}`,
      add: add("cpu"),
    });
  }
  if (card?.uefi || (!card && /rtx|gtx/i.test(model))) {
    const what = en ? "UEFI is the startup mode the graphics card needs." : "UEFI est le mode de démarrage dont la carte graphique a besoin.";
    if (on.firmware === "bios")
      out.push({
        id: "uefi",
        state: "block",
        title: en ? "PC startup" : "Démarrage du PC",
        fact: en
          ? "The PC must switch to the UEFI startup mode to work with the selected graphics card"
          : "Le PC doit passer au mode de démarrage UEFI pour fonctionner avec la carte graphique sélectionnée",
        info: {
          word: "UEFI",
          text: en
            ? `${what} This PC still uses the Legacy startup mode. Enable UEFI in the BIOS before installing the graphics card.`
            : `${what} Ce PC utilise encore le mode de démarrage Legacy. Activer l'UEFI dans le BIOS avant d'installer la carte graphique.`,
        },
        step: {
          when: "before",
          text: en
            ? "Convert the disk with Windows' MBR2GPT tool, then switch the motherboard to UEFI mode."
            : "Convertir le disque avec l'outil MBR2GPT de Windows, puis passer la carte mère en mode UEFI.",
        },
      });
    else if (on.firmware === "uefi")
      out.push({
        id: "uefi",
        state: "ok",
        title: en ? "PC startup" : "Démarrage du PC",
        fact: en
          ? "The PC already uses the UEFI startup mode, compatible with the selected graphics card"
          : "Le PC utilise déjà le mode de démarrage UEFI, compatible avec la carte graphique sélectionnée",
        info: { word: "UEFI", text: en ? `${what} This PC already uses it.` : `${what} Ce PC l'utilise déjà.` },
      });
  }
  if (card) {
    const b = card.length[1];
    out.push(
      {
        id: "psu",
        state: "check",
        title: en ? "Power supply" : "Alimentation",
        fact: en
          ? `Read the wattage on the power supply's label, inside the PC. Below ${card.psu} W, replace the power supply too`
          : `Lire la puissance sur l'étiquette de l'alimentation, à l'intérieur du PC. En dessous de ${card.psu} W, changer aussi l'alimentation`,
        step: { when: "buy", text: en ? "Read the power supply's wattage." : "Lire la puissance de l'alimentation." },
      },
      {
        id: "length",
        state: "check",
        title: en ? "Room in the case" : "Place dans le boîtier",
        fact: en
          ? `Check that the case has at least ${cm(b, en)} cm of room for the graphics card`
          : `Vérifier que le boîtier a au moins ${cm(b)} cm de place pour la carte graphique`,
        step: { when: "buy", text: en ? "Measure the room for the graphics card." : "Mesurer la place pour la carte graphique." },
      },
    );
  }
  if (card?.rebar)
    out.push({
      id: "rebar",
      step: { when: "after", text: en ? "Enable Resizable BAR in the BIOS." : "Activer Resizable BAR dans le BIOS." },
    });
  return out;
}

/**
 * Compatibilité des pièces choisies entre elles et avec celles qu'on garde.
 * Chaque point : { id, state, title, fact, info?, add?, step? } ; un point
 * sans state n'est qu'une étape ; info : un mot du fait, expliqué en
 * infobulle.
 * @param {object} pc  comme upgradePlan
 * @param {object[]} items  pièces du palier
 * @param {Set<string>} selected  emplacements choisis
 */
function allChecks(pc, items, selected, lang = "fr") {
  const en = lang === "en";
  const has = (slot) => items.some((i) => i.slot === slot);
  const pick = (slot) => (selected.has(slot) ? items.find((i) => i.slot === slot) : null);
  const add = (slot) => (has(slot) && !selected.has(slot) ? slot : undefined);
  const out = [];

  const newCpu = Boolean(pick("cpu"));
  const newBoard = Boolean(pick("board"));
  const newMem = pick("memory");
  const cpu = pick("cpu")?.to ?? shortCpu(pc.cpu?.name);
  const board = pick("board")?.to ?? pc.board ?? null;
  const mem = newMem ? (newMem.to.match(/DDR\d/i)?.[0].toUpperCase() ?? memType(pc)) : memType(pc);
  const cs = cpuSocket(cpu);
  const bs = boardSocket(board);
  const P = en
    ? {
        cpu: newCpu ? "The selected processor" : "The current processor",
        board: newBoard ? "the selected motherboard" : "the current motherboard",
        mem: newMem ? "The selected memory" : "The current memory",
      }
    : {
        cpu: newCpu ? "Le processeur sélectionné" : "Le processeur actuel",
        board: newBoard ? "la carte mère sélectionnée" : "la carte mère actuelle",
        mem: newMem ? "La mémoire sélectionnée" : "La mémoire actuelle",
      };
  const with_ = (who, ok, fem) =>
    en
      ? `${who} is ${ok ? "" : "in"}compatible with ${P.board}`
      : `${who} est ${ok ? "" : "in"}compatible avec ${P.board}`;

  if ((newCpu || newBoard) && cs && bs) {
    const fits = cs === bs;
    out.push({
      id: "socket",
      state: fits ? "ok" : "block",
      title: en ? "Processor and motherboard" : "Processeur et carte mère",
      fact: with_(P.cpu, fits),
      add: fits ? undefined : newCpu ? add("board") : add("cpu"),
    });
  }
  const need = memoryFor(bs);
  if ((newBoard || newMem) && need && mem) {
    const works = need === mem;
    out.push({
      id: "memory",
      state: works ? "ok" : "block",
      title: en ? "Memory and motherboard" : "Mémoire et carte mère",
      fact: with_(P.mem, works),
      add: works ? undefined : add("memory"),
    });
  }
  if (needsBios(cpu, board))
    out.push({
      id: "bios",
      state: "check",
      title: en ? "Motherboard update" : "Mise à jour de la carte mère",
      fact: en
        ? `The motherboard recognises ${P.cpu.toLowerCase()} after an update of its built-in software (the BIOS).`
        : `La carte mère reconnaît ${P.cpu.charAt(0).toLowerCase() + P.cpu.slice(1)} après une mise à jour de son logiciel intégré (le BIOS).`,
      step: {
        when: "before",
        text: en
          ? "Update the motherboard from its maker's website, with the old processor still in place."
          : "Mettre à jour la carte mère depuis le site de son fabricant, avec l'ancien processeur encore en place.",
      },
    });

  const gpu = pick("gpu");
  if (gpu) {
    const card = catalogCard(gpu.query ?? gpu.to);
    const model = card ? core(card.model) : gpu.to;
    out.push(
      ...cardLines(card, model, { cpu, newCpu, base: pc.gpu, board, newBoard, firmware: pc.firmware ?? null }, en, add),
    );
    out.push({
      id: "driver",
      step: {
        when: "after",
        text: en
          ? `Install the ${vendor(model)} driver for the graphics card.`
          : `Installer le pilote ${vendor(model)} de la carte graphique.`,
      },
    });
  }

  const from = boardSocket(pc.board);
  if (!selected.has("cooler") && bs && from && bs !== from) {
    const same = sameMount(from, bs);
    out.push({
      id: "cooler",
      state: same ? "check" : "block",
      title: en ? "Cooler" : "Ventirad",
      fact: same
        ? en
          ? `Check that the current cooler is ${bs} compatible. If not, buy a compatible one`
          : `Vérifier que le ventirad actuel est compatible ${bs}. Sinon, en acheter un compatible`
        : en
          ? `The current cooler doesn't fit the selected motherboard. Buy an ${bs} compatible cooler`
          : `Le ventirad actuel ne se fixe pas sur la carte mère sélectionnée. Acheter un ventirad compatible ${bs}`,
      add: add("cooler"),
    });
  }

  const SWAP = ["cpu", "board", "memory", "cooler"];
  const swap = SWAP.filter((s) => selected.has(s) && has(s));
  if (selected.has("board") && swap.length >= 2) {
    const names = swap.map((s) => (en ? SWAP_EN[s] : SWAP_FR[s]));
    const list = `${names.slice(0, -1).join(", ")} ${en ? "and" : "et"} ${names.at(-1)}`;
    out.push({
      id: "swap",
      step: {
        when: "during",
        text: en ? `Replace the ${list} together.` : `Remplacer ${list} ensemble.`,
      },
    });
  }
  return out;
}
const SWAP_FR = { cpu: "processeur", board: "carte mère", memory: "mémoire", cooler: "ventirad" };
const SWAP_EN = { cpu: "processor", board: "motherboard", memory: "memory", cooler: "cooler" };

/** Vérifications : ce qui a été comparé, et ce qu'on en lit. */
export function selectionChecks(pc, items, selected, lang = "fr") {
  return allChecks(pc, items, selected, lang).filter((l) => l.state);
}

/** Étapes, dans l'ordre : avant d'acheter, avant le montage, au montage, après. */
export function selectionSteps(pc, items, selected, lang = "fr") {
  const steps = allChecks(pc, items, selected, lang).filter((l) => l.step).map((l) => l.step);
  return ["buy", "before", "during", "after"]
    .map((when) => ({ when, texts: steps.filter((s) => s.when === when).map((s) => s.text) }))
    .filter((s) => s.texts.length);
}

/**
 * Gain de la carte choisie, freiné par le processeur gardé ou choisi ;
 * null sans carte choisie ou sans carte actuelle connue.
 */
export function selectionGain(pc, items, selected) {
  const gpu = selected.has("gpu") ? items.find((i) => i.slot === "gpu") : null;
  const base = gpuScore(pc.gpu);
  if (!gpu || !base || base < 8) return null;
  const cpu = (selected.has("cpu") ? items.find((i) => i.slot === "cpu")?.to : null) ?? pc.cpu?.name;
  const score = Math.min(gpuScore(gpu.query ?? gpu.to) ?? 0, cpuCap(cpu));
  return Math.floor((score / base) * 10) / 10;
}

/** Texte lisible d'une saisie : un lien devient les mots de son adresse. */
function readable(input) {
  const s = input.trim();
  if (!/^https?:\/\//i.test(s)) return s;
  try {
    const u = new URL(s);
    return decodeURIComponent(u.pathname)
      .replace(/\.[a-z]+$/i, "")
      .replace(/[-_/+.,]+/g, " ");
  } catch {
    return s;
  }
}

const SHOP_NAMES = [
  [/(^|\.)amazon\./, "Amazon"],
  [/ldlc\.com$/, "LDLC"],
  [/materiel\.net$/, "Materiel.net"],
  [/topachat\.com$/, "Top Achat"],
  [/cdiscount\.com$/, "Cdiscount"],
  [/fnac\.com$/, "Fnac"],
  [/boulanger\.com$/, "Boulanger"],
  [/rueducommerce\.fr$/, "Rue du Commerce"],
  [/grosbill\.com$/, "Grosbill"],
  [/alternate\.fr$/, "Alternate"],
  [/caseking\.de$/, "Caseking"],
  [/newegg\.com$/, "Newegg"],
];

/**
 * Le lien collé, prêt à être proposé : nom du marchand, et l'identifiant
 * Amazon Partenaires de Slowfi sur un lien Amazon. null : pas un lien.
 */
export function pastedLink(input) {
  const s = (input ?? "").trim();
  if (!/^https?:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "");
    const shop = SHOP_NAMES.find(([re]) => re.test(host))?.[1] ?? host;
    if (shop === "Amazon" && AMAZON_TAG) u.searchParams.set("tag", AMAZON_TAG);
    return { shop, url: u.href };
  } catch {
    return null;
  }
}

/**
 * Un composant saisi (nom ou lien), comparé au PC.
 * @param {string} input  nom, ou lien de produit
 * @param {string} [title]  titre de la page du lien, s'il a pu être lu
 * @returns {{ name:string, lines:object[], item:object }|null}  null : non
 *   reconnu ; item : la pièce, prête pour une configuration sur mesure, avec
 *   ses liens (celui collé, puis la recherche Amazon du même modèle)
 */
export function checkPart(input, pc, lang = "fr", title = null) {
  const text = [title, readable(input ?? "")].filter(Boolean).join(" ");
  const r = text ? readPart(text, pc, lang) : null;
  if (!r) return null;
  const pasted = pastedLink(input);
  const search = shopLinks(r.item.query);
  r.item.links = pasted
    ? [pasted, ...search.filter((l) => l.shop !== pasted.shop)]
    : search;
  return r;
}

function readPart(text, pc, lang) {
  const en = lang === "en";
  // Gain d'une carte sur l'actuelle : « ×2,4 ».
  const gainOf = (model) => {
    const g = gpuScore(model);
    const cur = gpuScore(pc.gpu);
    return g && cur
      ? `×${(Math.round((g / cur) * 10) / 10).toLocaleString(en ? "en-GB" : "fr-FR")}`
      : null;
  };
  const cpuNow = shortCpu(pc.cpu?.name);
  const chip = chipOf(pc.board);
  const mem = memType(pc);

  // Carte graphique du catalogue, puis toute carte reconnue.
  const card = catalogCard(text);
  if (card)
    return {
      name: cardName(card, lang),
      item: { slot: "gpu", to: cardName(card, lang), query: cardName(card), price: card.price, gain: gainOf(card.model) },
      lines: cardLines(card, core(card.model), { cpu: cpuNow, board: pc.board, firmware: pc.firmware }, en),
    };
  let m = text.match(/\b(rtx|gtx)\s*(\d{4})(\s*ti)?(\s*super)?\b|\b(rx)\s*(\d{4})(\s*xtx?)?\b|\b(arc)\s*([ab]\d{3})\b/i);
  if (m) {
    const name = m[0].replace(/\s+/g, " ").toUpperCase().replace(" TI", " Ti").replace(" SUPER", " Super").replace("ARC", "Arc");
    return { name, item: { slot: "gpu", to: name, query: name, price: null, gain: gainOf(name) }, lines: cardLines(null, name, { cpu: cpuNow, board: pc.board, firmware: pc.firmware }, en) };
  }

  // Processeur.
  m =
    text.match(/ryzen\s*([3579])\s*(\d{4})\s*(x3d|xt|x|gt|g|f)?\b/i) ??
    text.match(/(?:core\s*)?ultra\s*([579])\s*(2\d{2})\s*(kf|k|f)?\b/i) ??
    text.match(/\bi([3579])[\s-]*(\d{4,5})\s*(kf|ks|k|f)?\b/i);
  if (m) {
    const suffix = (m[3] ?? "").toUpperCase().replace("X3D", "X3D");
    const name = /ryzen/i.test(m[0])
      ? `Ryzen ${m[1]} ${m[2]}${suffix}`
      : /ultra/i.test(m[0])
        ? `Core Ultra ${m[1]} ${m[2]}${suffix}`
        : `Core i${m[1]}-${m[2]}${suffix}`;
    const cs = cpuSocket(name);
    const bs = boardSocket(pc.board);
    const lines = [];
    if (cs && bs)
      lines.push(
        cs === bs
          ? { id: "socket", state: "ok", label: en ? `${cs} socket: fits the ${chip}` : `Support ${cs} : se monte sur la ${chip}` }
          : { id: "socket", state: "block", label: en ? `${cs} socket: does not fit the ${chip}` : `Support ${cs} : ne se monte pas sur la ${chip}` },
      );
    else if (cs) lines.push({ id: "socket", state: "check", label: en ? `${cs} socket` : `Support ${cs}` });
    if (cs && cs === bs && needsBios(name, pc.board))
      lines.push({ id: "bios", state: "check", label: en ? `${chip} BIOS: update first` : `BIOS de la ${chip} : mise à jour avant` });
    const g = gpuScore(pc.gpu);
    if (cs && g && g > cpuCap(name) * 1.1)
      lines.push({ id: "cpu", state: "warn", label: en ? `Holds back the current card` : `Limite la carte graphique actuelle` });
    return { name, lines, item: { slot: "cpu", to: name, query: name, price: null } };
  }

  // Carte mère.
  const boardChip = chipOf(text);
  const bs = boardSocket(boardChip);
  if (boardChip && bs) {
    const lines = [];
    const cs = cpuSocket(pc.cpu?.name);
    if (cs && cpuNow)
      lines.push(
        cs === bs
          ? { id: "socket", state: "ok", label: en ? `${cpuNow}: fits` : `${cpuNow} : se monte` }
          : { id: "socket", state: "block", label: en ? `${cpuNow}: does not fit` : `${cpuNow} : ne se monte pas` },
      );
    const need = memoryFor(bs);
    if (mem)
      lines.push(
        !need
          ? { id: "memory", state: "check", label: en ? `${mem} memory: depends on the model` : `Mémoire ${mem} : selon le modèle` }
          : need === mem
            ? { id: "memory", state: "ok", label: en ? `${mem} memory` : `Mémoire ${mem}` }
            : { id: "memory", state: "block", label: en ? `${mem} memory: does not fit` : `Mémoire ${mem} : ne se monte pas` },
      );
    if (cs && cs === bs && needsBios(pc.cpu?.name, boardChip))
      lines.push({ id: "bios", state: "check", label: en ? `BIOS: update for the ${cpuNow}` : `BIOS : mise à jour pour le ${cpuNow}` });
    return {
      name: `${en ? "Motherboard" : "Carte mère"} ${boardChip}`,
      lines,
      item: { slot: "board", to: boardChip, query: `${en ? "motherboard" : "carte mère"} ${boardChip}`, price: null },
    };
  }

  // Mémoire.
  m = text.match(/\bddr\s*([345])\b/i);
  if (m) {
    const type = `DDR${m[1]}`;
    // « 2x16 Go » : 32 Go.
    const kit = text.match(/(\d)\s*x\s*(\d{1,3})\s*(?:go|gb)\b/i);
    const size = kit
      ? Number(kit[1]) * Number(kit[2])
      : text.match(/(?:^|\D)(\d{1,3})\s*(?:go|gb)\b/i)?.[1];
    const so = /so[\s-]*dimm/i.test(text);
    const laptop = (pc.memory ?? []).some((x) => x.formFactor === "SO-DIMM") || pc.laptop;
    const lines = [];
    const need = memoryFor(boardSocket(pc.board)) ?? mem;
    if (need)
      lines.push(
        need === type
          ? { id: "type", state: "ok", label: chip ? (en ? `Fits the ${chip}` : `Se monte sur la ${chip}`) : type }
          : { id: "type", state: "block", label: chip ? (en ? `Does not fit the ${chip} (${need})` : `Ne se monte pas sur la ${chip} (${need})`) : (en ? `${need} only` : `${need} seulement`) },
      );
    if (so !== Boolean(laptop))
      lines.push({
        id: "format",
        state: "block",
        label: laptop
          ? en ? "Desktop format: laptops take SO-DIMM" : "Format PC fixe : ce portable prend du SO-DIMM"
          : en ? "SO-DIMM: laptop format" : "SO-DIMM : format portable",
      });
    const name = [size && `${size} ${en ? "GB" : "Go"}`, type, so && "SO-DIMM"].filter(Boolean).join(" ");
    return { name, lines, item: { slot: "memory", to: name, query: `kit ${name}`, price: null } };
  }
  return null;
}
