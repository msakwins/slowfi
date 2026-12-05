// ─────────────────────────────────────────────────────────────────────────────
// Deux vues sous le nom d'une analyse : « Résultat » (le verdict, d'office)
// et la liste de ce qui a été lu (matériel, connexion, périphériques). Les
// deux restent montées : revenir au résultat ne rejoue pas son apparition.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import styled from "styled-components";
import { useLang, Segmented } from "./i18n.jsx";
import CopySummary from "./CopySummary.jsx";

const TEXT = {
  fr: { result: "Résultat", views: "Affichage" },
  en: { result: "Result", views: "View" },
};

const Box = styled.div`
  /* Le sélecteur de vue à gauche, « Copier le résumé » à droite. */
  > .bar {
    margin: 8px 0 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 16px;
  }
  /* Le verdict suit le sélecteur de près, au lieu de son grand espace
     habituel. */
  .pane > :first-child > .inner {
    padding-top: 0 !important;
  }
  /* Les listes aussi, sans leur marge du haut. */
  .details > :first-child {
    margin-top: 0;
  }
  .pane[hidden] {
    display: none;
  }
  .details {
    animation: views-in 0.3s ease both;
  }
  @keyframes views-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .details {
      animation: none;
    }
  }
`;

/**
 * @param {{ label: string, details: React.ReactNode, children: React.ReactNode }} props
 * label : nom de la seconde vue, avec son nombre d'éléments s'il y a lieu.
 * copy : construit le résumé à copier, ou absent.
 */
export default function ResultViews({ label, details, copy, children }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  const [view, setView] = useState("result");
  return (
    <Box>
      <div className="bar">
      <Segmented role="group" aria-label={t.views}>
        <button
          type="button"
          aria-pressed={view === "result"}
          onClick={() => setView("result")}
        >
          {t.result}
        </button>
        <button
          type="button"
          aria-pressed={view === "details"}
          onClick={() => setView("details")}
        >
          {label}
        </button>
      </Segmented>
      {copy && <CopySummary build={copy} />}
      </div>
      <div className="pane" hidden={view !== "result"}>
        {children}
      </div>
      {view === "details" && <div className="pane details">{details}</div>}
    </Box>
  );
}
