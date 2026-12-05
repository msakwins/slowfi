// ─────────────────────────────────────────────────────────────────────────────
// Page « Évolution » : un curseur « Performances visées », avec des paliers
// calculés pour ce PC (Essentiel, ×2, ×3…, Max). Le PC au trait montre les
// pièces à changer ; la liste donne l'actuel, le conseillé, le gain, le
// budget, et ce qui reste à vérifier. Les pièces ne sont proposées que si
// elles tiennent plusieurs années (lib/upgradePlan.js).
// Lit la dernière analyse du matériel de la visite (ui/planStore.js).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import styled from "styled-components";
import { Title, NeonButton } from "../ui/theme.js";
import { useLang } from "../ui/i18n.jsx";
import { usePlanInput } from "../ui/planStore.js";
import { performanceLevels } from "../lib/upgradePlan.js";
import { shopLinks, AFFILIATE } from "../lib/shopLinks.js";
import PcDrawing from "../ui/PcDrawing.jsx";
import { STATE_COLORS } from "../ui/GpuModels.jsx";
import { navigate } from "../ui/router.jsx";
import PartsToBuy from "../ui/PartsToBuy.jsx";
import Arrow from "../ui/Arrow.jsx";
import Info from "../ui/Info.jsx";
import {
  selectionChecks,
  selectionSteps,
  selectionGain,
  checkPart,
  pastedLink,
} from "../lib/compat.js";

// Suggestions de performance déjà couvertes par les scénarios.
const COVERED = new Set(["system-ssd", "system-bigger", "memory-more", "cpu"]);

const TEXT = {
  fr: {
    title: "Évolution",
    options: "Configurations possibles",
    target: "Performances visées",
    essential: "Essentiel",
    slots: {
      gpu: "Carte graphique",
      board: "Carte mère",
      cpu: "Processeur",
      cooler: "Ventirad",
      memory: "Mémoire",
      ssd: "SSD",
    },
    total: "Total",
    price: ([a, b]) => `${a} à ${b} €`,
    unlocks: {
      essential: "Démarrage et applications plus rapides",
      1080: "Jeux récents en 1080p, réglages élevés",
      1440: "Jeux récents en 1440p",
      "4k": "Jeux récents en 4K",
    },
    years: (y) => `environ ${y} ans`,
    kept: "Gardés",
    nothing: "Rien à changer",
    noData: "Aucune analyse du matériel",
    run: "Lancer le diagnostic",
    search: (m, shop) => `Rechercher ${m} sur ${shop}`,
    prices: "Voir les prix",
    others: "Autres suggestions",
    mult: (m) => `×${m.toLocaleString("fr-FR")}`,
    roles: {
      gpu: "Image en jeu, vidéo, 3D",
      board: "Relie toutes les pièces",
      cpu: "Calculs, chargements",
      cooler: "Refroidit le processeur",
      memory: "Programmes ouverts",
      ssd: "Stockage, démarrage",
    },
    checks: "Compatibilité",
    states: { ok: "Compatible d'après l'analyse du PC", check: "Compatibilité à vérifier", warn: "Compatibilité partielle", block: "Incompatible" },
    steps: "À faire",
    when: {
      buy: "Avant d'acheter",
      before: "Avant le montage",
      during: "Au montage",
      after: "Après",
    },
    add: {
      gpu: "Ajouter la carte graphique",
      board: "Ajouter la carte mère",
      cpu: "Ajouter le processeur",
      cooler: "Ajouter le ventirad",
      memory: "Ajouter la mémoire",
      ssd: "Ajouter le SSD",
    },
    priceNote: "Prix relevés le 5 décembre 2026 dans les boutiques françaises. Les prix changent souvent, vérifier avant d'acheter.",
    custom: "Configuration sur mesure",
    customHint: "Ajouter un composant pour vérifier qu'il est compatible avec les pièces actuelles du PC.",
    current: "Pièces actuelles",
    addPart: "Ajouter",
    buildHint: "Nom ou lien d'un composant",
    remove: (x) => `Retirer ${x}`,
    check: "Vérifier un composant",
    checkHint: "Nom ou lien du produit",
    unknown: "Composant non reconnu",
  },
  en: {
    title: "Upgrade",
    options: "Possible setups",
    target: "Target performance",
    essential: "Essential",
    slots: {
      gpu: "Graphics card",
      board: "Motherboard",
      cpu: "Processor",
      cooler: "CPU cooler",
      memory: "Memory",
      ssd: "SSD",
    },
    total: "Total",
    price: ([a, b]) => `€${a} to €${b}`,
    unlocks: {
      essential: "Faster startup and apps",
      1080: "Recent games in 1080p, high settings",
      1440: "Recent games in 1440p",
      "4k": "Recent games in 4K",
    },
    years: (y) => `about ${y} years`,
    kept: "Kept",
    nothing: "Nothing to change",
    noData: "No hardware analysis",
    run: "Run the diagnostic",
    search: (m, shop) => `Search ${m} on ${shop}`,
    prices: "See prices",
    others: "Other suggestions",
    mult: (m) => `×${m.toLocaleString("en-GB")}`,
    roles: {
      gpu: "Gaming, video, 3D",
      board: "Connects every part",
      cpu: "Processing, loading",
      cooler: "Cools the processor",
      memory: "Open programs",
      ssd: "Storage, startup",
    },
    checks: "Compatibility",
    states: { ok: "Compatible according to the PC analysis", check: "Compatibility to check", warn: "Partial compatibility", block: "Incompatible" },
    steps: "To do",
    when: {
      buy: "Before buying",
      before: "Before building",
      during: "While building",
      after: "After",
    },
    add: {
      gpu: "Add the graphics card",
      board: "Add the motherboard",
      cpu: "Add the processor",
      cooler: "Add the cooler",
      memory: "Add the memory",
      ssd: "Add the SSD",
    },
    priceNote: "Prices noted in French shops on 5 December 2026. Prices change often, check before buying.",
    custom: "Custom build",
    customHint: "Add a part to check that it's compatible with the PC's current parts.",
    current: "Current parts",
    addPart: "Add",
    buildHint: "Component name or link",
    remove: (x) => `Remove ${x}`,
    check: "Check a component",
    checkHint: "Product name or link",
    unknown: "Component not recognised",
  },
};


// Titre, et à droite le choix durable / économique.
const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  > *:first-child {
    margin: 0;
  }
`;

// Configurations du palier : une carte par option.
const Options = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
  margin-top: 18px;

  button {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 10px;
    align-items: center;
    padding: 10px 12px;
    border: 1px solid #1e293b;
    border-radius: 10px;
    background: none;
    font: inherit;
    text-align: left;
    color: #8fb3c4;
    cursor: pointer;
    transition: border-color 0.2s;
  }
  button:hover {
    border-color: #334155;
  }
  button[aria-pressed="true"] {
    border-color: var(--accent);
  }
  .n {
    grid-row: span 2;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 12px;
    font-weight: 700;
    background: #1e293b;
    color: #cdeef6;
  }
  button[aria-pressed="true"] .n {
    background: var(--accent);
    color: #0b1220;
  }
  .card {
    font-size: 14px;
    font-weight: 600;
    color: #e0fbff;
  }
  .price {
    font-size: 13px;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
`;

const Body = styled.div`
  display: flex;
  gap: 28px;
  margin-top: 28px;
  align-items: flex-start;

  @media (max-width: 560px) {
    flex-direction: column;
    align-items: center;
  }
`;

// Vérifications et étapes : une ligne par point, en trois colonnes.
const LINES = `
  .head {
    display: block;
    margin-top: 8px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: #64748b;
  }
  ul {
    margin: 6px 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 16px minmax(8em, 11em) minmax(0, 1fr);
    gap: 10px;
    padding: 10px 0;
    border-top: 1px solid #1e293b;
    font-size: 13px;
    line-height: 1.55;
    color: #8fb3c4;
  }
  .steps li {
    grid-template-columns: minmax(8em, 9.5em) minmax(0, 1fr);
  }
  .icon {
    display: flex;
    margin-top: 2px;
    color: var(--state);
  }
  .what,
  .when {
    font-weight: 600;
    color: #cdeef6;
  }
  .when {
    font-weight: 500;
    color: #64748b;
  }
  .fact button {
    display: block;
    margin-top: 6px;
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    padding: 2px 10px;
    border-radius: 999px;
    border: none;
    background: rgb(249 115 22 / 0.1);
    color: #fb923c;
    cursor: pointer;
    transition: background 0.15s;
  }
  .fact button:hover {
    background: rgb(249 115 22 / 0.2);
  }
  @media (max-width: 560px) {
    li {
      grid-template-columns: 16px minmax(0, 1fr);
    }
    .fact {
      grid-column: 2;
    }
  }
`;

const List = styled.div`
  flex: 1;
  min-width: 0;
  width: 100%;
  display: grid;
  gap: 16px;

  /* Pièce choisie : contour orange. Écartée : contour gris, texte en retrait.
     Un clic sur la carte passe de l'un à l'autre. */
  .item {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    align-items: end;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #1e293b;
    background: #0b1220;
    cursor: pointer;
    transition: border-color 0.2s ease;
  }
  .item:hover {
    border-color: #334155;
  }
  .item:focus-visible {
    outline: 2px solid #fdba74;
    outline-offset: 2px;
  }
  /* Interrupteur en haut à droite : orange quand la pièce est choisie. */
  .switch {
    position: absolute;
    top: 12px;
    right: 14px;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: rgb(249 115 22 / 0.35);
    transition: background 0.2s ease;
  }
  .switch::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fb923c;
    transform: translateX(14px);
    transition:
      transform 0.2s ease,
      background 0.2s ease;
  }
  .item.off .switch {
    background: #1e293b;
  }
  .item.off .switch::after {
    background: #64748b;
    transform: none;
  }
  .info {
    padding-right: 44px;
    transition: opacity 0.2s ease;
  }
  .item.fixed .info {
    padding-right: 0;
  }
  .item.off .info {
    opacity: 0.45;
  }
  .compat {
    ${LINES}
  }
  .role {
    font-size: 12px;
    color: #64748b;
  }
  .info > span {
    display: block;
  }
  .slot {
    grid-column: 1 / -1;
    font-size: 12px;
    color: #fb923c;
    font-weight: 600;
  }
  .to {
    font-size: 15px;
    font-weight: 600;
    color: #cdeef6;
  }
  .from {
    font-size: 13px;
    color: #64748b;
  }
  .meta {
    font-size: 13px;
    color: #8fb3c4;
    font-variant-numeric: tabular-nums;
  }
  .checks {
    grid-column: 1 / -1;
    margin: 4px 0 0;
    padding: 0 0 0 16px;
    font-size: 12px;
    line-height: 1.6;
    color: #8fb3c4;
  }
  .checks li::marker {
    color: var(--state);
  }
  /* Retirer une pièce : une croix, sans contour (la carte en a un). */
  .remove {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: none;
    background: none;
    color: #64748b;
    cursor: pointer;
    transition:
      color 0.15s,
      background 0.15s;
  }
  .remove:hover {
    color: #cdeef6;
    background: rgb(148 163 184 / 0.1);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: 8px;
  }
  .item.fixed {
    cursor: default;
    align-items: center;
  }
  .item.fixed:hover {
    border-color: #334155;
  }
  /* Marchand : pastille orange pâle, sans contour. */
  .shop {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    background: rgb(249 115 22 / 0.1);
    color: #fb923c;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    transition: background 0.15s;
  }
  .shop:hover {
    background: rgb(249 115 22 / 0.2);
  }
  &.custom {
    margin-top: 12px;
  }
  /* Sur mesure : le champ au-dessus des pièces ajoutées. */
  .build {
    display: flex;
    gap: 8px;
  }
  .build input {
    flex: 1;
    min-width: 0;
    font: inherit;
    font-size: 14px;
    padding: 10px 14px;
    border-radius: 10px;
    border: 1.5px solid #334155;
    background: #0b1220;
    color: #cdeef6;
    outline: none;
    transition: border-color 0.15s;
  }
  .build input::placeholder {
    color: #475569;
  }
  .build input:focus {
    border-color: rgb(249 115 22 / 0.7);
  }
  .build button {
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    padding: 0 18px;
    border-radius: 10px;
    border: 1.5px solid rgb(249 115 22 / 0.6);
    background: none;
    color: #fb923c;
    cursor: pointer;
    transition: background 0.15s;
  }
  .build button:hover {
    background: rgb(249 115 22 / 0.12);
  }
  .unknown {
    margin-top: -8px;
    font-size: 13px;
    color: #64748b;
  }
  .total {
    padding-top: 14px;
    border-top: 1px solid #1e293b;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 15px;
    font-weight: 600;
    color: #cdeef6;
    font-variant-numeric: tabular-nums;
  }
  /* Le prix, et l'infobulle sur la date du relevé. */
  .total .sum {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .total .sum button {
    padding: 0;
  }
  .years {
    margin-top: -8px;
    font-size: 13px;
    color: #8fb3c4;
  }
  .kept {
    font-size: 13px;
    line-height: 1.7;
    color: #64748b;
  }
  .kept b {
    font-weight: 600;
    color: #8fb3c4;
  }
  /* Sur mesure : la phrase sous le titre, et les pièces actuelles. */
  .hint {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: #8fb3c4;
  }
  .current {
    margin-top: 10px;
  }
  .current .head {
    margin: 0 0 4px;
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    font-weight: 500;
    color: #8fb3c4;
  }
  .current .row {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 7px 0;
    border-bottom: 1px solid #1e293b;
    font-size: 14px;
    color: #8fb3c4;
  }
  .current .row span + span {
    color: #cdeef6;
    text-align: right;
  }
  .empty {
    font-size: 15px;
    color: #8fb3c4;
  }
`;

const OthersHead = styled.p`
  margin: 40px 0 0;
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-weight: 500;
  color: #8fb3c4;
`;

const None = styled.div`
  margin-top: 12px;
  display: grid;
  justify-items: start;
  gap: 16px;
  color: #8fb3c4;
  font-size: 15px;
`;

// Sans analyse : le PC au trait remplit le fond de la page, et se dessine.
const Sketch = styled.div`
  position: relative;
  min-height: 460px;

  .backdrop {
    position: absolute;
    right: -10px;
    top: 0;
    width: min(380px, 70%);
    pointer-events: none;
    opacity: 0.55;
  }
  .backdrop svg {
    max-width: none;
  }
  .backdrop .on * {
    stroke: #22d3ee;
    stroke-opacity: 0.35;
    stroke-width: 1;
    animation-duration: 1.6s;
  }
  .backdrop .on .fill {
    fill: none;
  }
  .backdrop .case {
    stroke: #22d3ee;
    stroke-opacity: 0.25;
    stroke-width: 1;
  }
  > :not(.backdrop) {
    position: relative;
  }
`;

const ALL = ["board", "cpu", "cooler", "memory", "gpu", "ssd", "psu"];

const clean = (s) =>
  s?.replace(/\(R\)|\(TM\)|CPU|@.*$/gi, "").replace(/\s+/g, " ").trim() ?? null;

/** Les pièces gardées, d'après la dernière analyse. */
function keptParts(pc, changed, t, lang) {
  const out = [];
  const GB = 1024 ** 3;
  if (!changed.includes("gpu") && pc.gpu) out.push(pc.gpu);
  if (!changed.includes("cpu") && pc.cpu?.name) out.push(clean(pc.cpu.name));
  if (!changed.includes("board") && pc.board) out.push(pc.board);
  const sticks = (pc.memory ?? []).filter((m) => m.capacity);
  if (!changed.includes("memory") && sticks.length) {
    const total = Math.round(sticks.reduce((n, m) => n + m.capacity, 0) / GB);
    out.push(`${total} ${lang === "en" ? "GB" : "Go"} ${sticks[0].type ?? ""}`.trim());
  }
  return out;
}


// Curseur : une piste fine, des encoches aux paliers, le remplissage qui
// passe du orange pâle au orange vif ; les noms des paliers sous leur encoche.
const THUMB = 16;
const Slider = styled.div`
  margin-top: 16px;

  .top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    font-size: 13px;
    color: #8fb3c4;
  }
  .mult {
    font-size: 22px;
    font-weight: 700;
    color: var(--heat);
    font-variant-numeric: tabular-nums;
    transition: color 0.3s;
  }
  .rail {
    position: relative;
    margin-top: 12px;
    height: ${THUMB}px;
  }
  .notch {
    position: absolute;
    top: 50%;
    width: 6px;
    height: 6px;
    margin: -3px 0 0 -3px;
    border-radius: 50%;
    background: #334155;
    pointer-events: none;
  }
  .notch.lit {
    background: #fed7aa;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    margin: 0;
    background: none;
    -webkit-appearance: none;
    appearance: none;
    cursor: pointer;
  }
  input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(
        90deg,
        #fed7aa,
        var(--heat) var(--pct),
        #1e293b var(--pct)
      );
  }
  input::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: ${THUMB}px;
    height: ${THUMB}px;
    margin-top: -6px;
    border-radius: 50%;
    background: var(--heat);
    border: 3px solid #020617;
    box-shadow: 0 0 0 1px var(--heat), 0 0 10px rgb(249 115 22 / 0.45);
    position: relative;
    z-index: 1;
  }
  input:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 2px #fdba74;
  }
  .stops {
    position: relative;
    height: 20px;
    margin-top: 8px;
  }
  .stops button {
    position: absolute;
    transform: translateX(-50%);
    font: inherit;
    font-size: 13px;
    color: #64748b;
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    white-space: nowrap;
  }
  .stops button:first-child {
    transform: none;
  }
  .stops button:last-child {
    transform: translateX(-100%);
  }
  .stops button[aria-pressed="true"] {
    color: var(--heat);
    font-weight: 600;
  }
`;

// Couleur du palier : du orange pâle au orange profond.
const HEAT = ["#fdba74", "#fb923c", "#f97316", "#ea580c"];
const heatOf = (k) => HEAT[Math.round(k * (HEAT.length - 1))];
// Position d'une encoche, alignée sur le centre du curseur natif.
const at = (k) => `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${k})`;


// Configuration sur mesure : gardée sur l'appareil.
const BUILD_KEY = "slowfi-build";
function loadBuild() {
  try {
    const v = JSON.parse(localStorage.getItem(BUILD_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x?.slot && x?.to) : [];
  } catch {
    return [];
  }
}
function saveBuild(b) {
  try {
    localStorage.setItem(BUILD_KEY, JSON.stringify(b));
  } catch {
    // Sans stockage : gardée le temps de la visite.
  }
}

/** La pièce actuelle d'un emplacement, pour la ligne « remplace ». */
function currentOf(pc, slot, lang) {
  if (slot === "gpu") return pc.gpu ?? null;
  if (slot === "cpu") return pc.cpu?.name ?? null;
  if (slot === "board") return pc.board ?? null;
  if (slot === "memory") return keptParts(pc, ["gpu", "cpu", "board"], null, lang)[0] ?? null;
  return null;
}

/** Champ « Sur mesure » : un nom ou un lien devient une pièce. */
function BuildField({ pc, t, lang, onAdd }) {
  const [text, setText] = useState("");
  const [unknown, setUnknown] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    // Lien : le nom du produit est souvent dans le titre de sa page, que
    // seule l'application peut lire.
    let title = null;
    if (pastedLink(text) && window.slowfi?.pageTitle) {
      setBusy(true);
      title = await window.slowfi.pageTitle(text.trim()).catch(() => null);
      setBusy(false);
    }
    const r = checkPart(text, pc, lang, title);
    if (!r) return setUnknown(true);
    onAdd(r.item);
    setText("");
    setUnknown(false);
  };
  return (
    <>
      <form className="build" onSubmit={submit}>
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setUnknown(false);
          }}
          placeholder={t.buildHint}
          aria-label={t.buildHint}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" disabled={busy}>
          {t.addPart}
        </button>
      </form>
      {unknown && <div className="unknown">{t.unknown}</div>}
    </>
  );
}


// Pastille d'un point : coche, point d'exclamation, point d'interrogation, croix.
const GLYPH = {
  ok: "M5 8.2l2 2 4-4.4",
  warn: "M8 4.8v3.6M8 11h.01",
  check: "M6.4 6.4a1.7 1.7 0 1 1 2.4 1.6c-.5.3-.8.6-.8 1.2M8 11.2h.01",
  block: "M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4",
};
function StateIcon({ state, label }) {
  return (
    <span className="icon">
    <Info icon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d={GLYPH[state]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>}>{label}</Info>
    </span>
  );
}

// Vérifications (ce qui a été comparé, avec les valeurs lues), puis les
// étapes, rangées par moment.
function Compat({ lines, steps, t, onAdd }) {
  if (!lines.length && !steps.length) return null;
  return (
    <div className="compat">
      {lines.length > 0 && (
        <>
          <b className="head">{t.checks}</b>
          <ul>
            {lines.map((l) => (
              <li key={l.id} style={{ "--state": STATE_COLORS[l.state] }}>
                <StateIcon state={l.state} label={t.states[l.state]} />
                <span className="what">{l.title}</span>
                <span className="fact">
                  {l.info && l.fact.includes(l.info.word) ? (
                    <>
                      {l.fact.slice(0, l.fact.indexOf(l.info.word))}
                      <Info label={l.info.word}>{l.info.text}</Info>
                      {l.fact.slice(l.fact.indexOf(l.info.word) + l.info.word.length)}
                    </>
                  ) : (
                    l.fact
                  )}
                  {l.add && onAdd && (
                    <button type="button" onClick={() => onAdd(l.add)}>
                      + {t.add[l.add]}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {steps.length > 0 && (
        <>
          <b className="head">{t.steps}</b>
          <ul className="steps">
            {steps.map((s) => (
              <li key={s.when}>
                <span className="when">{t.when[s.when]}</span>
                <span>{s.texts.join(" ")}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// Liens d'une pièce : celui collé (avec l'identifiant Slowfi sur Amazon),
// puis la recherche Amazon du même modèle.
function ShopButtons({ item, t }) {
  const links = item.links?.length ? item.links : shopLinks(item.query);
  return links.map((l) => (
    <a
      key={l.shop}
      className="shop"
      href={l.url}
      target="_blank"
      rel={AFFILIATE && l.shop === "Amazon" ? "sponsored noreferrer" : "noreferrer"}
      title={t.search(item.to, l.shop)}
    >
      {l.shop === "Amazon" ? t.prices : l.shop}
      <Arrow />
    </a>
  ));
}

/** Configuration sur mesure : des pièces ajoutées par nom ou lien. */
function CustomBuild({ pc, build, setBuild, t, lang }) {
  const items = build.map((it) => ({ ...it, from: currentOf(pc, it.slot, lang) }));
  const all = new Set(items.map((x) => x.slot));
  const lines = items.length ? selectionChecks(pc, items, all, lang) : [];
  const steps = items.length ? selectionSteps(pc, items, all, lang) : [];
  const gain = selectionGain(pc, items, all);
  // Les pièces avec lesquelles la compatibilité est vérifiée.
  const now = ["cpu", "board", "memory", "gpu"]
    .map((slot) => [slot, currentOf(pc, slot, lang)])
    .filter(([, name]) => name);
  const total = items
    .filter((x) => x.price)
    .reduce((n, x) => [n[0] + x.price[0], n[1] + x.price[1]], [0, 0]);
  return (
    <>
      <OthersHead>{t.custom}</OthersHead>
      <List className="custom">
        <p className="hint">{t.customHint}</p>
        <BuildField
          pc={pc}
          t={t}
          lang={lang}
          onAdd={(item) =>
            setBuild([...build.filter((b) => b.slot !== item.slot), item])
          }
        />
        {items.map((it) => (
          <div className="item fixed" key={it.slot}>
            <div className="info">
              <span className="slot">{t.slots[it.slot]}</span>
              <span className="role">{t.roles[it.slot]}</span>
              <span className="to">{it.to}</span>
              <span className="meta">
                {[it.gain, it.price && t.price(it.price)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {it.from && <span className="from">{clean(it.from)}</span>}
            </div>
            <div className="actions">
              <ShopButtons item={it} t={t} />
              <button
                type="button"
                className="remove"
                onClick={() => setBuild(build.filter((b) => b.slot !== it.slot))}
                aria-label={t.remove(it.to)}
                title={t.remove(it.to)}
              >
                <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>
        ))}
        {(total[1] > 0 || gain) && (
          <div className="total">
            <span>{gain ? t.mult(gain) : t.total}</span>
            {total[1] > 0 && (
              <span className="sum">
                {t.price(total)}
                <Info>{t.priceNote}</Info>
              </span>
            )}
          </div>
        )}
        <Compat lines={lines} steps={steps} t={t} />
        {now.length > 0 && (
          <div className="current">
            <p className="head">{t.current}</p>
            {now.map(([slot, name]) => (
              <div className="row" key={slot}>
                <span>{t.slots[slot]}</span>
                <span>{clean(name)}</span>
              </div>
            ))}
          </div>
        )}
      </List>
    </>
  );
}

export default function UpgradePage() {
  const { lang } = useLang();
  const t = TEXT[lang];
  const input = usePlanInput();
  const [pick, setLevel] = useState(1);
  // Pièce survolée dans la liste : retracée sur le dessin.
  const [hot, setHot] = useState(null);
  // Pièces décochées, pour le palier affiché.
  const [off, setOff] = useState({ id: null, slots: [] });
  // Configuration sur mesure.
  const [build, setBuildState] = useState(loadBuild);
  // Option choisie dans le palier.
  const [opt, setOpt] = useState(0);
  const setBuild = (b) => {
    setBuildState(b);
    saveBuild(b);
  };
  // Changer de palier : toutes ses pièces cochées.
  const setPick = (n) => {
    setLevel(n);
    setOpt(0);
    setOff({ id: null, slots: [] });
  };

  if (!input)
    return (
      <Sketch as="section">
        <div className="backdrop" aria-hidden="true">
          <PcDrawing changed={ALL} />
        </div>
        <Title>{t.title}</Title>
        <None>
          {t.noData}
          <NeonButton onClick={() => navigate("/diagnostic")}>
            <span className="neon">{t.run}</span>
          </NeonButton>
        </None>
      </Sketch>
    );

  const levels = performanceLevels(input.pc, input.perf, lang);
  const i = Math.min(pick, levels.length - 1);
  const tier = levels[i];
  const options = tier.options ?? [];
  const o = Math.min(opt, Math.max(options.length - 1, 0));
  // Le palier, avec les pièces de l'option choisie.
  const level = { ...tier, ...(options[o] ?? {}), id: `${tier.id}-${o}` };
  const choose = (n) => {
    setOpt(n);
    setOff({ id: null, slots: [] });
  };
  const offSlots = off.id === level.id ? off.slots : [];
  const changed = level.items.map((x) => x.slot).filter((s) => !offSlots.includes(s));
  const selected = new Set(changed);
  const toggle = (slot) =>
    setOff({
      id: level.id,
      slots: offSlots.includes(slot)
        ? offSlots.filter((s) => s !== slot)
        : [...offSlots, slot],
    });
  const total = level.items
    .filter((x) => selected.has(x.slot) && x.price)
    .reduce((t, x) => [t[0] + x.price[0], t[1] + x.price[1]], [0, 0]);
  const gain = selected.has("gpu")
    ? (selectionGain(input.pc, level.items, selected) ?? level.mult)
    : null;
  const lines = selectionChecks(input.pc, level.items, selected, lang);
  const steps = selectionSteps(input.pc, level.items, selected, lang);
  const kept = keptParts(input.pc, changed, t, lang);
  // Un processeur plus ancien pour le même support ne tient pas en jeu :
  // proposé au niveau Essentiel seulement.
  const others = (input.perf ?? []).filter(
    (p) => !COVERED.has(p.id),
  );
  const label = (l) => l.label ?? t.essential;

  return (
    <section>
      <Head>
        <Title>{t.title}</Title>
      </Head>
      {levels.length > 1 && (
        <Slider
          style={{
            "--heat": heatOf(i / (levels.length - 1)),
            "--pct": at(i / (levels.length - 1)),
          }}
        >
          <div className="top">
            <span>{t.target}</span>
            <span className="mult">
              {gain ? t.mult(gain) : label(level)}
            </span>
          </div>
          <div className="rail">
            {levels.map((l, n) => (
              <span
                key={l.id}
                className={n <= i ? "notch lit" : "notch"}
                style={{ left: at(n / (levels.length - 1)) }}
              />
            ))}
          <input
            type="range"
            min="0"
            max={levels.length - 1}
            step="1"
            value={i}
            onChange={(e) => setPick(Number(e.target.value))}
            aria-label={t.target}
            aria-valuetext={label(level)}
          />
          </div>
          <div className="stops">
            {levels.map((l, n) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={n === i}
                onClick={() => setPick(n)}
                style={{
                  left:
                    n === 0
                      ? 0
                      : n === levels.length - 1
                        ? "100%"
                        : at(n / (levels.length - 1)),
                }}
              >
                {label(l)}
              </button>
            ))}
          </div>
        </Slider>
      )}
      {options.length > 1 && (
        <Options role="group" aria-label={t.options}>
          {options.map((x, n) => (
            <button key={n} type="button" aria-pressed={n === o} onClick={() => choose(n)}>
              <span className="n">{n + 1}</span>
              <span className="card">{x.items.find((it) => it.slot === "gpu")?.to}</span>
              <span className="price">{t.price(x.total)}</span>
            </button>
          ))}
        </Options>
      )}

      <Body>
        <PcDrawing key={level.id} changed={changed} hot={hot} />
        <List>
          {level.items.length === 0 ? (
            <div className="empty">{t.nothing}</div>
          ) : (
            <>
              {level.items.map((it) => (
                <div
                  className={selected.has(it.slot) ? "item" : "item off"}
                  key={it.slot}
                  onMouseEnter={() => setHot(it.slot)}
                  onMouseLeave={() => setHot(null)}
                  onFocus={() => setHot(it.slot)}
                  onBlur={() => setHot(null)}
                  onClick={(e) => {
                    if (!e.target.closest("a, button")) toggle(it.slot);
                  }}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggle(it.slot);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected.has(it.slot)}
                >
                  <span className="switch" aria-hidden="true" />
                  <div className="info">
                  <span className="slot">{t.slots[it.slot]}</span>
              <span className="role">{t.roles[it.slot]}</span>
                  <span className="to">{it.to}</span>
                  <span className="meta">
                    {[it.gain, it.price && t.price(it.price)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {it.from && <span className="from">{clean(it.from)}</span>}
                  </div>
                  <div className="actions">
                    <ShopButtons item={it} t={t} />
                  </div>
                </div>
              ))}
              {total[1] > 0 && (
                <div className="total">
                  <span>{t.total}</span>
                  <span className="sum">
                    {t.price(total)}
                    <Info>{t.priceNote}</Info>
                  </span>
                </div>
              )}
              <div className="years">
                {t.unlocks[level.unlocks ?? "essential"]}
                {level.years && ` · ${t.years(level.years)}`}
              </div>
            </>
          )}
          {kept.length > 0 && (
            <div className="kept">
              <b>{t.kept}</b>
              <br />
              {kept.join(" · ")}
            </div>
          )}
          <Compat lines={lines} steps={steps} t={t} onAdd={toggle} />
        </List>
      </Body>
      <CustomBuild
        pc={input.pc}
        build={build}
        setBuild={setBuild}
        t={t}
        lang={lang}
      />
      {others.length > 0 && (
        <>
          <OthersHead>{t.others}</OthersHead>
          <PartsToBuy parts={others} kind="upgrades" bare />
        </>
      )}
    </section>
  );
}
