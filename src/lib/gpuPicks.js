// ─────────────────────────────────────────────────────────────────────────────
// Cartes graphiques à comparer, et ce que le PC en dit.
//
// Pour chaque modèle : niveau en jeu (même échelle que goals.js), budget
// indicatif, alimentation conseillée par le fabricant, longueur courante des
// modèles du commerce, lignes PCIe, et s'il exige un démarrage UEFI.
//
// Ce que l'analyse permet de vérifier :
// - mode de démarrage (Legacy ou UEFI) : les GeForce RTX 50 n'ont plus de
//   BIOS vidéo Legacy, écran noir sans UEFI ;
// - version PCIe, d'après le chipset de la carte mère : une carte câblée en
//   x8 perd des performances sur un port PCIe 3.0 ;
// - processeur ancien : il freine une carte puissante ;
// Ce qu'elle ne lit pas (alimentation, place dans le boîtier) reste à vérifier,
// avec le chiffre à comparer.
// ─────────────────────────────────────────────────────────────────────────────

import { gpuScore, OLD_CPU } from "./goals.js";

// Relevé le 5 décembre 2026 : du premier prix au prix médian des boutiques
// françaises.
export const GPU_PICKS_DATE = { fr: "décembre 2026", en: "December 2026" };

/**
 * @type {{ model: string, vram: number, price: [number, number], psu: number,
 *   length: [number, number], lanes: 8|16, uefi: boolean, rebar?: boolean }[]}
 */
export const GPU_CATALOG = [
  { model: "Intel Arc B580", vram: 12, price: [740, 820], psu: 600, length: [250, 290], lanes: 8, uefi: true, rebar: true },
  { model: "GeForce RTX 5060", vram: 8, price: [550, 600], psu: 550, length: [200, 280], lanes: 8, uefi: true },
  { model: "Radeon RX 9060 XT", vram: 16, price: [780, 860], psu: 550, length: [230, 300], lanes: 16, uefi: false },
  { model: "GeForce RTX 5060 Ti", vram: 16, price: [890, 980], psu: 600, length: [200, 300], lanes: 8, uefi: true },
  { model: "GeForce RTX 5070", vram: 12, price: [940, 1080], psu: 650, length: [240, 320], lanes: 16, uefi: true },
  { model: "Radeon RX 9070", vram: 16, price: [900, 1050], psu: 650, length: [260, 330], lanes: 16, uefi: false },
  { model: "Radeon RX 9070 XT", vram: 16, price: [1000, 1200], psu: 750, length: [280, 340], lanes: 16, uefi: false },
  { model: "GeForce RTX 5070 Ti", vram: 16, price: [1460, 1740], psu: 750, length: [300, 340], lanes: 16, uefi: true },
  { model: "GeForce RTX 5080", vram: 16, price: [1950, 2400], psu: 850, length: [300, 350], lanes: 16, uefi: true },
];

/**
 * Version PCIe du port de la carte graphique, d'après le chipset écrit dans
 * le nom de la carte mère : 3 (ou moins), 4 (ou plus), null si inconnu.
 */
export function pcieGen(board) {
  const m = (board ?? "").match(
    /(?:^|[\s-])([ABHQXZ])(\d{2,3})[A-Z]{0,2}(?=[\s-]|$)/i,
  );
  if (!m) return null;
  const [, letter, digits] = m;
  if (digits.length === 2) return 3;
  const n = Number(digits);
  // AMD : A320 à X470 et A520 en PCIe 3.0 ; B550, X570, AM5 en 4.0 ou 5.0.
  if (/[ABX]/i.test(letter)) {
    if ([320, 350, 370, 450, 470, 520].includes(n)) return 3;
    if ([550, 570, 620, 650, 670, 850, 870].includes(n)) return 4;
  }
  // Intel : séries 100 à 400 en PCIe 3.0, 500 et plus en 4.0 ou 5.0.
  if (n >= 100 && n < 500) return 3;
  if (n >= 500) return 4;
  return null;
}

/** Nom avec la mémoire vidéo : « GeForce RTX 5060 8 Go ». */
export function cardName(card, lang = "fr") {
  return `${card.model} ${card.vram} ${lang === "en" ? "GB" : "Go"}`;
}

/** « 26 » → « ×2,4 » : le gain sur la carte actuelle. */
function gainOf(score, current, en) {
  if (!current) return null;
  const g = Math.round((score / current) * 10) / 10;
  return `×${g.toLocaleString(en ? "en-GB" : "fr-FR")}`;
}

/**
 * Ce que le PC dit d'une carte : chaque point a un état, ok, check (à
 * vérifier), warn (perte de performances) ou block (ne fonctionnera pas).
 * @param {{ model:string, psu:number, length:[number,number], lanes:number,
 *   uefi:boolean, rebar?:boolean }} card
 * @param {{ cpu?:object|null, board?:string|null, firmware?:"uefi"|"bios"|null }} pc
 * @param {"fr"|"en"} [lang]
 * @returns {{ id:string, state:"ok"|"check"|"warn"|"block", label:string }[]}
 */
export function gpuChecks(card, pc, lang = "fr") {
  const en = lang === "en";
  const out = [];
  const score = gpuScore(card.model) ?? 0;

  // Démarrage : Legacy bloque les cartes sans BIOS vidéo Legacy.
  if (card.uefi) {
    if (pc.firmware === "bios")
      out.push({
        id: "uefi",
        state: "block",
        label: en ? "Legacy boot: switch to UEFI" : "Démarrage Legacy : passer en UEFI",
      });
    else if (pc.firmware === "uefi")
      out.push({ id: "uefi", state: "ok", label: en ? "UEFI boot" : "Démarrage UEFI" });
    else
      out.push({ id: "uefi", state: "check", label: en ? "UEFI boot" : "Démarrage UEFI" });
  }

  // Port PCIe : une carte x8 sur PCIe 3.0 perd des performances.
  const gen = pcieGen(pc.board);
  if (gen === 3 && (card.lanes === 8 || card.rebar))
    out.push({
      id: "pcie",
      state: "warn",
      label: en ? "PCIe 3.0: reduced performance" : "PCIe 3.0 : performances réduites",
    });
  else if (gen === 3)
    out.push({ id: "pcie", state: "ok", label: "PCIe 3.0" });
  else if (gen === 4)
    out.push({ id: "pcie", state: "ok", label: en ? "PCIe 4.0 or later" : "PCIe 4.0 ou plus" });

  // Intel Arc : Resizable BAR, sans quoi les performances s'effondrent.
  if (card.rebar)
    out.push({
      id: "rebar",
      state: gen === 3 ? "warn" : "check",
      label: en ? "Resizable BAR enabled" : "Resizable BAR activé",
    });

  // Processeur : un ancien freine une carte de milieu de gamme et plus.
  if (pc.cpu?.name) {
    const old = OLD_CPU(pc.cpu) && score >= 27;
    out.push({
      id: "cpu",
      state: old ? "warn" : "ok",
      label: old
        ? en
          ? "Processor holds it back"
          : "Processeur limitant"
        : en
          ? "Processor suited"
          : "Processeur adapté",
    });
  }

  // Ce que l'analyse ne lit pas.
  out.push(
    {
      id: "psu",
      state: "check",
      label: en ? `${card.psu} W power supply` : `Alimentation ${card.psu} W`,
    },
    {
      id: "length",
      state: "check",
      label: en
        ? `${card.length[0]}–${card.length[1]} mm of room in the case`
        : `${card.length[0]} à ${card.length[1]} mm de place dans le boîtier`,
    },
  );
  return out;
}

/** L'état le plus grave d'une liste de points. */
export function worstState(checks) {
  const order = ["block", "warn", "check", "ok"];
  return order.find((s) => checks.some((c) => c.state === s)) ?? "ok";
}

/**
 * Cartes à comparer pour un usage : celles qui atteignent le niveau demandé
 * et dépassent nettement la carte actuelle, de la moins chère à la plus
 * puissante, six au plus.
 * @param {{ gpu?:string|null, cpu?:object|null, board?:string|null,
 *   firmware?:"uefi"|"bios"|null }} pc
 * @param {number} need  niveau demandé par l'usage
 * @param {string|null} pick  modèle conseillé, mis en avant
 * @param {"fr"|"en"} [lang]
 */
export function gpuChoices(pc, need, pick, lang = "fr") {
  const en = lang === "en";
  const current = gpuScore(pc.gpu);
  return GPU_CATALOG.map((c) => ({ ...c, score: gpuScore(c.model) ?? 0 }))
    .filter(
      (c) => c.score >= need && (current == null || c.score >= current * 1.3),
    )
    .slice(0, 6)
    .map((c) => {
      const checks = gpuChecks(c, pc, lang);
      return {
        model: cardName(c, lang),
        query: cardName(c),
        gain: gainOf(c.score, current, en),
        price: c.price,
        psu: c.psu,
        checks,
        state: worstState(checks),
        pick: c.model === pick,
      };
    });
}
