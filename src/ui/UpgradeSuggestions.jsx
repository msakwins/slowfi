// ─────────────────────────────────────────────────────────────────────────────
// Suggestions d'amélioration, dans les résultats du matériel : un aperçu qui
// donne envie d'ouvrir la page « Évolution ». La pièce qui apporte le plus est
// montrée en clair, avec son gain ; les autres en gris, sur le PC au trait en
// fond. Le détail (usages, scénarios, budgets) est sur la page.
// L'usage choisi est gardé dans le navigateur, partagé avec la page.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useEffect } from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";
import { setPlanInput } from "./planStore.js";
import { navigate } from "./router.jsx";
import { performanceLevels } from "../lib/upgradePlan.js";
import PcDrawing from "./PcDrawing.jsx";
import Arrow from "./Arrow.jsx";

const KEY = "slowfi-goal";

const TEXT = {
  fr: {
    title: "Suggestions d'amélioration",
    slots: {
      gpu: "Carte graphique",
      board: "Carte mère",
      cpu: "Processeur",
      cooler: "Ventirad",
      memory: "Mémoire",
      ssd: "SSD",
    },
    price: ([a, b]) => `${a} à ${b} €`,
    open: "Voir les suggestions d'amélioration",
  },
  en: {
    title: "Upgrade suggestions",
    slots: {
      gpu: "Graphics card",
      board: "Motherboard",
      cpu: "Processor",
      cooler: "CPU cooler",
      memory: "Memory",
      ssd: "SSD",
    },
    price: ([a, b]) => `€${a} to €${b}`,
    open: "See upgrade suggestions",
  },
};

const Head = styled.p`
  margin: 32px 0 0;
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  font-weight: 500;
  color: #8fb3c4;
`;

const Card = styled.div`
  margin-top: 12px;
  padding: 18px 20px 20px;
  border-radius: 12px;
  border: 1px solid #1e293b;
  background: #0b1220;
  /* Le texte à gauche, le PC au trait entier à droite. */
  display: grid;
  grid-template-columns: minmax(0, 1fr) 118px;
  gap: 20px;
  align-items: center;

  .drawing {
    width: 118px;
    pointer-events: none;
  }
  .slot {
    font-size: 12px;
    font-weight: 600;
    color: #fb923c;
  }
  .to {
    margin-top: 2px;
    font-size: 16px;
    font-weight: 700;
    color: #cdeef6;
  }
  .meta {
    margin-top: 2px;
    font-size: 14px;
    color: #cdeef6;
    font-variant-numeric: tabular-nums;
  }
  .gain {
    color: #fb923c;
    font-weight: 700;
  }
  .others {
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
    line-height: 1.7;
    color: #475569;
  }
  .open {
    margin-top: 16px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    padding: 8px 18px;
    border-radius: 999px;
    border: 1px solid rgb(249 115 22 / 0.75);
    box-shadow: 0 0 10px rgb(249 115 22 / 0.2);
    background: none;
    color: #fb923c;
    cursor: pointer;
    transition:
      background 0.15s,
      gap 0.15s;
  }
  .open:hover {
    background: rgb(249 115 22 / 0.12);
    gap: 12px;
  }
  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr);
    .drawing {
      display: none;
    }
  }
`;

export function loadGoal() {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (g?.usage) return g;
  } catch {
    // Choix illisible : valeurs par défaut.
  }
  return { usage: "office", budget: "moderate" };
}

/** Garde le choix dans le navigateur, et le renvoie. */
export function saveGoal(g) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    // Sans stockage, le choix vaut pour la visite en cours.
  }
  return g;
}

/**
 * @param {{ data: object, perf: object[] }} props
 *   data : ce que lit upgradePlan ; perf : suggestions de performance
 */
export default function UpgradeSuggestions({ data, perf }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  // La page « Évolution » repart de cette analyse.
  useEffect(() => {
    setPlanInput({ pc: data, perf });
  });

  const levels = performanceLevels(data, perf, lang);
  // La pièce montrée : le premier palier au-delà d'Essentiel, sinon
  // Essentiel.
  const scenario =
    [levels[1], levels[0]].find((l) => l?.items.length) ?? null;
  if (!scenario) return null;
  const [top, ...rest] = scenario.items;
  const others = [
    ...rest,
    ...levels
      .filter((l) => l !== scenario)
      .flatMap((l) => l.items)
      .filter((i) => i.slot !== top.slot),
  ]
    .filter((i, n, all) => all.findIndex((x) => x.slot === i.slot) === n)
    .slice(0, 3);

  return (
    <>
      <Head>{t.title}</Head>
      <Card>
        <div className="text">
        <div className="slot">{t.slots[top.slot]}</div>
        <div className="to">{top.to}</div>
        <div className="meta">
          {top.gain && <span className="gain">{top.gain}</span>}
          {top.gain && top.price && " · "}
          {top.price && t.price(top.price)}
        </div>
        {others.length > 0 && (
          <ul className="others">
            {others.map((i) => (
              <li key={i.slot}>
                {t.slots[i.slot]}
                {lang === "en" ? ": " : " : "}
                {i.to}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="open"
          onClick={() => navigate("/evolution")}
        >
          {t.open}
          <Arrow />
        </button>
        </div>
        {/* La pièce montrée, qui se trace en boucle. */}
        <div className="drawing" aria-hidden="true">
          <PcDrawing changed={[top.slot]} loop />
        </div>
      </Card>
    </>
  );
}
