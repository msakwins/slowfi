// ─────────────────────────────────────────────────────────────────────────────
// Page « Diagnostic » de l'application : le diagnostic complet, lancé
// depuis le bouton de l'accueil avec les analyses choisies.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import styled from "styled-components";
import { Title } from "../ui/theme.js";
import { useText } from "../ui/i18n.jsx";
import CombinedAnalysis from "./CombinedAnalysis.jsx";
import { HeadSlot } from "../ui/PasteStep.jsx";

const TEXT = {
  fr: { title: "Diagnostic complet" },
  en: { title: "Full diagnostic" },
};

// Titre à gauche, « Relancer l'analyse » à droite ; le bouton déborde de la
// ligne sans la grandir : rien ne bouge quand il apparaît.
const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;

  .slot > * {
    margin: -14px 0;
  }
`;

export default function DiagnosticPage() {
  const t = useText(TEXT);
  const [slot, setSlot] = useState(null);
  return (
    <section>
      <Head>
        <Title>{t.title}</Title>
        <div className="slot" ref={setSlot} />
      </Head>
      <HeadSlot.Provider value={slot}>
        <CombinedAnalysis autoStart />
      </HeadSlot.Provider>
    </section>
  );
}
