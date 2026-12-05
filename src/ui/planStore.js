// ─────────────────────────────────────────────────────────────────────────────
// Dernière lecture du matériel pour la page « Évolution » : ce que lit
// upgradePlan (lib/upgradePlan.js) et les suggestions de performance
// (lib/upgrades.js). Gardée sur l'appareil 30 jours : la page s'ouvre
// directement sur les scénarios tant que l'analyse est récente.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";

const KEY = "slowfi-plan";
const MAX_AGE = 30 * 24 * 3600 * 1000;

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v?.pc && Date.now() - (v.at ?? 0) < MAX_AGE) return v;
  } catch {
    // Illisible : comme sans analyse.
  }
  return null;
}

let current = load();
const listeners = new Set();

/** @param {{ pc: object, perf: object[] }|null} value */
export function setPlanInput(value) {
  current = value && { ...value, at: Date.now() };
  try {
    if (current) localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Sans stockage : gardée le temps de la visite.
  }
  listeners.forEach((fn) => fn(current));
}

export function usePlanInput() {
  const [value, setValue] = useState(current);
  useEffect(() => {
    listeners.add(setValue);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}
