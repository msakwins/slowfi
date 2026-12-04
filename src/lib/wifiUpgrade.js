// ─────────────────────────────────────────────────────────────────────────────
// Carte Wi-Fi plus récente, quand la box accepte une génération que la carte
// n'a pas, et seulement si le PC peut la recevoir :
// - Wi-Fi 7 : Windows 11 24H2 ou plus récent (build 26100) ;
// - puce Intel BE200 : processeurs Intel seulement ; sur AMD, puce MediaTek ;
// - carte CNVi (Intel 9560, AX201, AX211…) : liée au chipset, son emplacement
//   n'accepte souvent pas une carte ordinaire. Sur un PC fixe, une carte PCIe
//   règle la question ; sur un portable, rien à conseiller.
// Ce qui n'a pas pu être lu devient un point à vérifier avant l'achat.
// Même forme que les autres suggestions (upgrades.js), affichée par
// PartsToBuy.
// ─────────────────────────────────────────────────────────────────────────────

import { genMax } from "./maxSpeed.js";

// Budgets indicatifs, en euros, relevés en décembre 2026.
const PRICES = {
  "pcie-7": [40, 70],
  "m2-7": [20, 35],
  "pcie-6": [25, 45],
  "m2-6": [15, 25],
};

const WIN11_24H2 = 26100;

const CNVI =
  /\b(?:9461|9462|9560|AX101|AX201|AX203|AX211|BE201|BE202|(?:AX)?1550[is]|(?:AX)?16[579]0[is])\b/i;

/**
 * Le gain, en débit réel près de la box : la moitié du débit de lien, de la
 * carte actuelle puis d'une carte courante de la génération visée.
 */
function gainOf(max, card, target, en) {
  const from = max.nearReal ?? max.real ?? (card.mbps ? Math.round(card.mbps / 2) : null);
  const top = genMax(target);
  const to = top ? Math.round(top / 2 / 100) * 100 : null;
  const gen = `Wi-Fi ${target === 7 ? "7" : "6E"}`;
  const num = (v) => v.toLocaleString(en ? "en-GB" : "fr-FR");
  if (en)
    return from && to
      ? `Replacing the Wi-Fi ${card.gen} card with a ${gen} card would go from ${num(from)} to about ${num(to)} Mb/s.`
      : `Replacing the Wi-Fi ${card.gen} card with a ${gen} card would make full use of the router.`;
  return from && to
    ? `Le remplacement de la carte Wi-Fi ${card.gen} par une carte ${gen} permettrait de passer de ${num(from)} à environ ${num(to)} Mb/s.`
    : `Le remplacement de la carte Wi-Fi ${card.gen} par une carte ${gen} permettrait de profiter pleinement de la box.`;
}

/** Carte CNVi (Intel, liée au chipset) d'après son nom. */
export function isCnvi(name) {
  return CNVI.test(name ?? "");
}

/**
 * @param {{ card: {name: string, gen: number}|null, router: {gen: number}|null,
 *   platform: {build: number|null, cpu: "intel"|"amd"|null, laptop: boolean|null}|null }} max
 * @param {"fr"|"en"} [lang]
 * @returns {{ id: string, title: string, reason: string, query: string, price: [number, number], checks: string[] }[]}
 */
export function recommendWifiCard(max, lang = "fr") {
  const en = lang === "en";
  const { card, router } = max ?? {};
  if (!card || !router || router.gen <= card.gen || router.gen < 6) return [];
  const target = router.gen >= 7 ? 7 : 6;
  const p = max.platform ?? {};

  // Wi-Fi 7 : Windows trop ancien, la carte ne servirait à rien.
  if (target === 7 && p.build != null && p.build < WIN11_24H2) return [];
  // Portable à carte CNVi : pas de carte ordinaire possible.
  const cnvi = isCnvi(card.name);
  if (p.laptop === true && cnvi) return [];

  const laptop = p.laptop === true;
  const checks = [];
  if (target === 7 && p.build == null)
    checks.push(
      en ? "Windows 11 24H2 or later" : "Windows 11 24H2 ou plus récent",
    );
  if (p.laptop == null) checks.push(en ? "Desktop PC" : "PC fixe");
  if (laptop)
    checks.push(
      en ? "M.2 2230 slot (E key)" : "Emplacement M.2 2230 (clé E)",
      en
        ? "No card whitelist in the BIOS (HP, Lenovo)"
        : "Pas de liste blanche dans le BIOS (HP, Lenovo)",
    );
  else checks.push(en ? "Free PCIe x1 slot" : "Emplacement PCIe x1 libre");

  // Puce : Intel BE200 / AX210, MediaTek sur AMD pour le Wi-Fi 7.
  const amd = p.cpu === "amd";
  if (target === 7 && p.cpu == null)
    checks.push(
      en
        ? "Intel processor (AMD: MediaTek chip)"
        : "Processeur Intel (AMD : puce MediaTek)",
    );

  const gen = `Wi-Fi ${target === 7 ? "7" : "6E"}`;
  const chip = target === 7 ? (amd ? "MediaTek" : "BE200") : "AX210";
  const title = laptop
    ? en
      ? `Wi-Fi: M.2 ${gen} card (${chip})`
      : `Wi-Fi : carte M.2 ${gen} (${chip})`
    : en
      ? `Wi-Fi: PCIe ${gen} card${amd && target === 7 ? " (MediaTek chip)" : ""}`
      : `Wi-Fi : carte PCIe ${gen}${amd && target === 7 ? " (puce MediaTek)" : ""}`;
  const query = laptop
    ? `carte M.2 ${gen} ${target === 7 ? (amd ? "MT7925" : "BE200") : "AX210"}`
    : `carte PCIe ${gen}${target === 7 ? (amd ? " MediaTek" : " BE200") : " AX210"}`;

  return [
    {
      id: "wifi-card",
      title,
      gain: gainOf(max, card, target, en),
      reason: en
        ? `Current card: ${card.name} (Wi-Fi ${card.gen}) · Router: Wi-Fi ${router.gen}`
        : `Carte actuelle : ${card.name} (Wi-Fi ${card.gen}) · Box : Wi-Fi ${router.gen}`,
      query,
      price: PRICES[`${laptop ? "m2" : "pcie"}-${target}`],
      checks,
    },
  ];
}
