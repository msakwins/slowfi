// ─────────────────────────────────────────────────────────────────────────────
// Débit maximum possible : ce que chaque élément accepte, du PC jusqu'à
// internet (Windows).
//
//   netsh wlan show drivers              normes prises en charge par la carte
//   netsh wlan show networks mode=bssid  norme annoncée par la box connectée
//   Get-NetAdapterAdvancedProperty       vitesses du port Ethernet (JSON)
//
// Fonctions pures, libellés français et anglais de netsh.
// ─────────────────────────────────────────────────────────────────────────────

// Génération Wi-Fi de chaque norme 802.11.
const GEN = { b: 1, a: 2, g: 3, n: 4, ac: 5, ax: 6, be: 7 };

/** « 802.11ax » → 6 ; null si inconnue. */
export function wifiGen(radio) {
  const m = String(radio ?? "").match(/802\.11\s*(be|ax|ac|n|g|a|b)\b/i);
  return m ? GEN[m[1].toLowerCase()] : null;
}

// Nom lisible : sans (R), (TM).
const clean = (s) =>
  s
    .replace(/\((R|TM|C)\)/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

/**
 * Carte Wi-Fi : nom, génération la plus haute, 6 GHz pris en charge.
 * @param {string} raw
 */
export function parseWifiCard(raw) {
  const types = raw.match(
    /(?:Types de radios? pris en charge|Radio types supported)[^\w:\n]*:\s*(.+)/i,
  );
  if (!types) return null;
  const gens = [...types[1].matchAll(/802\.11\s*(be|ax|ac|n|g|a|b)\b/gi)].map(
    (m) => GEN[m[1].toLowerCase()],
  );
  if (gens.length === 0) return null;
  // Le nom : la ligne « Pilote » / « Driver » avant la liste, sinon la
  // description de l'interface.
  const before = raw.slice(0, types.index);
  const driver = [...before.matchAll(/(?:^|\n)\s*(?:Pilote|Driver)[^\w:\n]*:\s*(.+)/gi)].pop();
  const desc = raw.match(/(?:^|\n)\s*Description[^\w:\n]*:\s*(.+)/i);
  const name = clean((driver ?? desc)?.[1] ?? "");
  // Bandes : « 6 GHz » dans la liste des bandes prises en charge.
  const after = raw.slice(types.index, types.index + 3000);
  const sixGhz = /\n\s*6\s*GHz/i.test(after);
  return { name, gen: Math.max(...gens), sixGhz };
}

/**
 * Box : norme annoncée par le point d'accès connecté (son adresse BSSID
 * retrouvée dans la liste des réseaux).
 * @param {string} raw
 */
export function parseRouter(raw) {
  const mac = "([0-9a-f]{2}(?::[0-9a-f]{2}){5})";
  // Interface : « AP BSSID : … » ou « Point d'accès … : … ».
  const own = raw.match(
    new RegExp(`(?:AP BSSID|Point d.acc[eè]s)[^\\n:]*:\\s*${mac}`, "i"),
  );
  if (!own) return null;
  const at = raw.search(
    new RegExp(`\\n\\s*BSSID \\d+[^\\w:\\n]*:\\s*${own[1]}`, "i"),
  );
  if (at < 0) return null;
  // Le bloc de ce BSSID, jusqu'au suivant.
  const rest = raw.slice(at + 1);
  const end = rest.search(/\n\s*(?:BSSID|SSID) \d+/i);
  const block = end < 0 ? rest : rest.slice(0, end);
  const radio = block.match(/(?:Type de radio|Radio type)[^\w:\n]*:\s*(.+)/i);
  const gen = radio ? wifiGen(radio[1]) : null;
  return gen ? { gen } : null;
}

/** « 2.5 Gbps Full Duplex », « 1,0 Gbit/s … », « 100 Mbps … » → Mb/s. */
function toMbps(text) {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*([GM])\s*(?:b(?:it)?(?:ps|\/s)|o)/i);
  if (!m) return null;
  const v = parseFloat(m[1].replace(",", "."));
  return m[2].toUpperCase() === "G" ? v * 1000 : v;
}

/**
 * Ports Ethernet : nom et vitesse la plus haute acceptée.
 * @param {string} raw
 * @returns {{ name: string, max: number }[]}
 */
export function parseEthernetPorts(raw) {
  const ports = [];
  const re =
    /"InterfaceDescription"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"ValidDisplayValues"\s*:\s*\[([^\]]*)\]/g;
  for (const m of raw.matchAll(re)) {
    const name = clean(m[1].replace(/\\"/g, '"'));
    // Le Wi-Fi n'a pas de port.
    if (/wi-?fi|wireless|802\.11|wlan/i.test(name)) continue;
    const speeds = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"/g)]
      .map((s) => toMbps(s[1]))
      .filter((v) => v != null);
    if (speeds.length) ports.push({ name, max: Math.max(...speeds) });
  }
  return ports;
}

// Débit de lien maximal pour une antenne, par génération et largeur de
// canal (MHz).
const PER_STREAM = {
  4: { 20: 72.2, 40: 150 },
  5: { 80: 433.3, 160: 866.7 },
  6: { 80: 600.5, 160: 1201 },
  7: { 160: 1441.2, 320: 2882.4 },
};
// Largeur courante quand la carte ne la dit pas.
const USUAL_WIDTH = { 4: 40, 5: 80, 6: 80, 7: 160 };

// Cartes connues : antennes et largeur.
const KNOWN = [
  [/\b(?:BE200|BE1750|BE1770)\b/i, { streams: 2, width: 320 }],
  [/\bBE202\b/i, { streams: 2, width: 160 }],
  [/\b(?:AX200|AX201|AX210|AX211|AX411|AX1650|AX1675|AX1690|MT7922|RZ608|RZ616)\b/i, { streams: 2, width: 160 }],
  [/\b(?:9461|9462|3165|3168)\b/i, { streams: 1, width: 80 }],
];

/**
 * Débit de lien maximal de la carte ; exact quand le nom (ou la liste des
 * cartes connues) donne la largeur, sinon la valeur courante (2 antennes).
 * @param {{ name: string, gen: number }} card
 */
export function cardMax(card) {
  const table = PER_STREAM[card.gen];
  if (!table) return null;
  const known = KNOWN.find(([re]) => re.test(card.name))?.[1];
  const named = card.name.match(/\b(80|160|320)\s*MHz\b/i);
  const width = known?.width ?? (named ? Number(named[1]) : null);
  const streams = known?.streams ?? 2;
  const w = width && table[width] ? width : USUAL_WIDTH[card.gen];
  return {
    mbps: Math.round(table[w] * streams),
    exact: Boolean(width && table[width]),
    streams,
  };
}

/**
 * Débit de lien d'une carte courante d'une génération donnée : 2 antennes,
 * 160 MHz (prudent : le PC ne sait pas si la box ouvre le 320 MHz).
 */
export function genMax(gen) {
  const table = PER_STREAM[gen];
  if (!table) return null;
  return Math.round((table[160] ?? table[USUAL_WIDTH[gen]]) * 2);
}

// Boîtiers portables (Win32_SystemEnclosure.ChassisTypes).
const LAPTOP_CHASSIS = new Set([8, 9, 10, 11, 12, 14, 18, 21, 30, 31, 32]);

/**
 * Le PC, pour savoir quelle carte Wi-Fi il accepte : version de Windows,
 * marque du processeur, portable ou non (lignes Slowfi* de la commande).
 * @returns {{ build: number|null, cpu: "intel"|"amd"|null, laptop: boolean|null }|null}
 */
export function parsePlatform(raw) {
  const get = (k) =>
    raw.match(new RegExp(`(?:^|\\n)\\s*${k}\\s*:\\s*(.*)`, "i"))?.[1].trim() ?? null;
  const build = get("SlowfiBuild");
  const cpu = get("SlowfiCpu");
  const battery = get("SlowfiBattery");
  const chassis = get("SlowfiChassis");
  if (build == null && cpu == null && battery == null && chassis == null)
    return null;
  const types = (chassis ?? "").split(/\D+/).filter(Boolean).map(Number);
  return {
    build: build && /^\d+$/.test(build) ? Number(build) : null,
    cpu: /intel/i.test(cpu ?? "") ? "intel" : /amd/i.test(cpu ?? "") ? "amd" : null,
    laptop:
      battery == null && chassis == null
        ? null
        : Number(battery) > 0 || types.some((t) => LAPTOP_CHASSIS.has(t)),
  };
}

/** Puissance du signal reçu (dBm), lue dans netsh. */
export function parseRssi(raw) {
  const m = raw.match(/(?:^|\n)\s*Rssi[^\w:\n]*:\s*(-?\d+)/i);
  return m ? Number(m[1]) : null;
}

/**
 * Tout ce qui est lisible, et le point le plus lent.
 * @param {string} raw sortie de la commande
 * @param {{ ssid?: string|null, linkRate?: number|null, estimatedReal?: number|null }} wifi
 * @param {number|null} [download] dernier test de débit (Mb/s)
 */
export function maxSpeed(raw, wifi, download = null) {
  const card = parseWifiCard(raw);
  const router = parseRouter(raw);
  const ports = parseEthernetPorts(raw);
  if (!card && !router && ports.length === 0) return null;
  const port = ports.length
    ? ports.reduce((a, b) => (b.max > a.max ? b : a))
    : null;
  const cardLimit = card ? cardMax(card) : null;

  // Wi-Fi : la carte ou la box, la plus ancienne des deux ; à égalité, la
  // liaison elle-même (distance, obstacles).
  let slowest = "link";
  if (card && router && card.gen < router.gen) slowest = "card";
  else if (card && router && router.gen < card.gen) slowest = "router";
  const wifiReal = wifi.estimatedReal ?? null;
  const portReal = port ? Math.round(port.max * 0.94) : null;
  // Près de la box : la liaison au maximum de la carte, avec le même
  // rendement que l'estimation actuelle (la moitié du débit de lien).
  const nearReal =
    cardLimit?.mbps && wifi.linkRate && cardLimit.mbps > wifi.linkRate * 1.1
      ? Math.round(cardLimit.mbps * 0.5)
      : null;

  return {
    card: card && { ...card, ...(cardLimit ?? {}) },
    router: router && { ...router, ssid: wifi.ssid ?? null },
    link: wifi.linkRate ?? null,
    rssi: parseRssi(raw),
    platform: parsePlatform(raw),
    real: wifiReal,
    nearReal,
    portReal,
    port,
    download,
    slowest,
    // En Ethernet, plus rapide que le Wi-Fi actuel ?
    wired: portReal != null && (wifiReal == null || portReal > wifiReal) ? portReal : null,
  };
}
