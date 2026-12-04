// ─────────────────────────────────────────────────────────────────────────────
// Dernier BIOS du constructeur (ASUS), lu après l'analyse du matériel : le
// constat sur le BIOS compare alors les versions au lieu de l'âge.
//
// Sur le site, une fonction Vercel ; dans l'application, le processus
// principal ; en développement, le serveur Vite. Même adresse partout.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import { canLookupBios } from "../lib/biosLookup.js";
import { diagnoseComponents } from "../lib/components.js";

const API = "/api/bios";
// Une recherche par modèle et par session.
const cache = new Map();

function fetchLatest(machine) {
  const key = `${machine.maker}|${machine.model}`;
  if (!cache.has(key)) {
    const q = new URLSearchParams({ maker: machine.maker, model: machine.model });
    cache.set(
      key,
      fetch(`${API}?${q}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => body?.latest ?? null)
        .catch(() => null),
    );
  }
  return cache.get(key);
}

/** Le dernier BIOS reste à chercher pour ces résultats. */
export function needsBiosCheck(hardware) {
  const c = hardware?.components;
  return Boolean(c?.bios?.version && !c.biosLatest && canLookupBios(c.machine));
}

/**
 * Résultats du matériel complétés par le dernier BIOS ; null si rien n'a été
 * trouvé (le constat sur l'âge reste alors en place).
 */
export async function withBiosLatest(hardware) {
  if (!needsBiosCheck(hardware)) return null;
  const c = hardware.components;
  const latest = await fetchLatest(c.machine);
  if (!latest) return null;
  return {
    ...hardware,
    components: diagnoseComponents(c, { biosLatest: latest }),
  };
}

/** Les mêmes résultats, mis à jour quand le dernier BIOS est connu. */
export function useBiosChecked(hardware) {
  const [checked, setChecked] = useState(null);
  useEffect(() => {
    let live = true;
    setChecked(null);
    withBiosLatest(hardware).then((h) => {
      if (live && h) setChecked({ from: hardware, h });
    });
    return () => {
      live = false;
    };
  }, [hardware]);
  return checked?.from === hardware ? checked.h : hardware;
}
