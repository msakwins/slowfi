// ─────────────────────────────────────────────────────────────────────────────
// Pièces à remplacer, ou améliorations possibles (kind="upgrades") : la
// pièce, pourquoi, quoi chercher, un budget indicatif et les liens vers les
// marchands. Un conseil sans achat (query null) n'a ni lien ni budget.
// N'apparaît que si l'analyse le justifie.
// ─────────────────────────────────────────────────────────────────────────────
import React from "react";
import styled from "styled-components";
import { glowHover } from "./theme.js";
import { useLang } from "./i18n.jsx";
import { shopLinks, AFFILIATE } from "../lib/shopLinks.js";
import { PRICES_DATE } from "../lib/parts.js";

const TEXT = {
  fr: {
    title: "Pièces à remplacer",
    upgrades: "Suggestions d'amélioration",
    budget: ([a, b]) => `Budget indicatif : ${a} à ${b} € (${PRICES_DATE})`,
    on: (shop) => `Rechercher sur ${shop}`,
    affiliate:
      "Lien affilié : en tant que Partenaire Amazon, Slowfi réalise un bénéfice sur les achats remplissant les conditions requises, sans surcoût. Les suggestions ne dépendent que de l'analyse",
    plain: "Suggestions établies à partir de l'analyse",
  },
  en: {
    title: "Parts to replace",
    upgrades: "Upgrade suggestions",
    budget: ([a, b]) => `Rough budget: €${a} to €${b} (November 2026)`,
    on: (shop) => `Search on ${shop}`,
    affiliate:
      "Affiliate link: as an Amazon Associate, Slowfi earns from qualifying purchases, at no extra cost. Suggestions depend only on the analysis",
    plain: "Suggestions based on the analysis",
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

const List = styled.ul`
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 12px;

  /* Le cadre : seulement la suggestion, pas les points de sa liste. */
  > li {
    padding: 14px 16px;
    border-radius: 12px;
    border: 1px solid #1e293b;
    background: #0b1220;
  }
  .title {
    font-size: 15px;
    font-weight: 700;
    color: #cdeef6;
  }
  .gain {
    margin-top: 6px;
    font-size: 14px;
    line-height: 1.6;
    color: #cdeef6;
  }
  .reason,
  .meta {
    margin-top: 4px;
    font-size: 13px;
    line-height: 1.6;
    color: #8fb3c4;
  }
  .meta {
    color: #64748b;
  }
  /* À vérifier avant l'achat : une liste grise, sans cases. */
  .checks {
    margin: 10px 0 0;
    padding: 0 0 0 18px;
    list-style: disc;
    font-size: 13px;
    line-height: 1.7;
    color: #8fb3c4;
  }
  .checks li {
    padding: 0;
    border: none;
    background: none;
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
  .links a {
    font-size: 13px;
    font-weight: 600;
    padding: 6px 14px;
    border-radius: 999px;
    /* Contour de 1,5 px à l'œil, et une lueur discrète. */
    border: 1px solid rgb(var(--accent-rgb) / 0.75);
    box-shadow:
      inset 0 0 0 1px rgb(var(--accent-rgb) / 0.3),
      0 0 7px rgb(var(--accent-rgb) / 0.2);
    color: var(--accent-light);
    text-decoration: none;
  }
  .links a {
    display: inline-block;
  }
  .links a {
    ${glowHover}
  }
`;

const Note = styled.p`
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #64748b;
`;

/**
 * @param {{
 *   parts: { id:string, title:string, gain?:string, reason:string, query:string|null, price:[number,number]|null }[],
 *   kind?: "parts"|"upgrades",
 * }} props
 */
export default function PartsToBuy({ parts, kind = "parts", bare = false }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  if (!parts?.length) return null;
  return (
    <>
      {/* bare : l'intertitre est posé par le bloc parent (UpgradeSuggestions). */}
      {!bare && <Head>{kind === "upgrades" ? t.upgrades : t.title}</Head>}
      <List>
        {parts.map((p) => (
          <li key={p.id}>
            <div className="title">{p.title}</div>
            {/* Ce que la suggestion apporte, en une phrase. */}
            {p.gain && <div className="gain">{p.gain}</div>}
            <div className="reason">{p.reason}</div>
            {p.query && (
              <>
                {p.price && <div className="meta">{t.budget(p.price)}</div>}
                {p.checks?.length > 0 && (
                  <ul className="checks">
                    {p.checks.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                )}
                <div className="links">
                  {shopLinks(p.query).map((l) => (
                    <a
                      key={l.shop}
                      href={l.url}
                      target="_blank"
                      rel={AFFILIATE ? "sponsored noreferrer" : "noreferrer"}
                    >
                      {t.on(l.shop)}
                    </a>
                  ))}
                </div>
              </>
            )}
          </li>
        ))}
      </List>
      {parts.some((p) => p.query) && (
        <Note>{AFFILIATE ? t.affiliate : t.plain}</Note>
      )}
    </>
  );
}
