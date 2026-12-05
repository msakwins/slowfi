// ─────────────────────────────────────────────────────────────────────────────
// Bouton « Copier le résumé » : place un texte dans le presse-papiers, avec
// un repli pour les navigateurs qui refusent l'accès direct.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";

/** Copie un texte ; renvoie true si c'est fait. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Presse-papiers refusé (page sans focus, navigateur ancien) : l'ancienne
    // méthode, par une zone de texte temporaire, passe encore souvent.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

const Small = styled.button`
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  margin-right: -10px;
  border: none;
  border-radius: 8px;
  background: none;
  color: #8fb3c4;
  cursor: pointer;
  white-space: nowrap;
  transition:
    color 0.15s,
    background 0.15s;

  &:hover {
    color: #cdeef6;
    background: rgb(148 163 184 / 0.08);
  }
  &[data-done] {
    color: #4ade80;
  }
  svg {
    flex: none;
  }
`;

const ICON = {
  copy: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="5.5" y="5.5" width="8" height="8" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 3.5v-.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  done: (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/** @param {{ build: () => string }} props construit le texte au moment du clic */
export default function CopySummary({ build }) {
  const { lang } = useLang();
  const [done, setDone] = useState(false);
  const label =
    lang === "fr"
      ? done
        ? "Résumé copié"
        : "Copier le résumé"
      : done
        ? "Summary copied"
        : "Copy summary";

  return (
    <Small
      type="button"
      data-done={done || undefined}
      onClick={async () => {
        if (await copyText(build())) {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }
      }}
    >
      {done ? ICON.done : ICON.copy}
      {label}
    </Small>
  );
}
