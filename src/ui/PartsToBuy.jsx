// ─────────────────────────────────────────────────────────────────────────────
// Pièces à remplacer, ou améliorations possibles (kind="upgrades") : la
// pièce, pourquoi, quoi chercher, un budget indicatif et les liens vers les
// marchands. Un conseil sans achat (query null) n'a ni lien ni budget.
// N'apparaît que si l'analyse le justifie.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from "react";
import styled from "styled-components";
import { glowHover } from "./theme.js";
import { useLang } from "./i18n.jsx";
import { shopLinks, AFFILIATE } from "../lib/shopLinks.js";
import { PRICES_DATE } from "../lib/parts.js";
import Arrow from "./Arrow.jsx";
import Info from "./Info.jsx";
import GpuModels, { STATE_COLORS } from "./GpuModels.jsx";

const TEXT = {
  fr: {
    title: "Pièces à remplacer",
    upgrades: "Suggestions d'amélioration",
    budget: ([a, b]) => `Budget indicatif : ${a} à ${b} € (${PRICES_DATE})`,
    on: (shop) => (shop === "Amazon" ? "Voir les prix" : shop),
    models: "Comparer les modèles",
    before: "Avant le montage",
    states: { ok: "Compatible d'après l'analyse du PC", check: "Compatibilité à vérifier", warn: "Compatibilité partielle", block: "Incompatible" },
    range: ([a, b]) => `${a} à ${b} €`,
    choice: { best: "Meilleur choix", second: "Second choix" },
    used: "occasion",
    new: "neuf",
    affiliate:
      "Lien affilié : en tant que Partenaire Amazon, Slowfi réalise un bénéfice sur les achats remplissant les conditions requises, sans surcoût. Les suggestions ne dépendent que de l'analyse",
    plain: "Suggestions établies à partir de l'analyse",
  },
  en: {
    title: "Parts to replace",
    upgrades: "Upgrade suggestions",
    budget: ([a, b]) => `Rough budget: €${a} to €${b} (November 2026)`,
    on: (shop) => (shop === "Amazon" ? "See prices" : shop),
    models: "Compare models",
    before: "Before installing",
    states: { ok: "Compatible according to the PC analysis", check: "Compatibility to check", warn: "Partial compatibility", block: "Incompatible" },
    range: ([a, b]) => `€${a} to €${b}`,
    choice: { best: "Best choice", second: "Second choice" },
    used: "used",
    new: "new",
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
  .before {
    margin-top: 10px;
    font-size: 12px;
    font-weight: 600;
    color: #8fb3c4;
  }
  .before + .checks {
    margin-top: 2px;
  }
  .checks li {
    padding: 0;
    border: none;
    background: none;
  }
  /* Point lu sur ce PC : la puce prend la couleur de son état. */
  .checks li::marker {
    color: var(--state, #8fb3c4);
  }
  .checks .warn,
  .checks .block {
    color: var(--state);
  }
  .more {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    padding: 6px 14px;
    border-radius: 999px;
    border: 1px solid #334155;
    background: none;
    color: #cdeef6;
    cursor: pointer;
  }
  .more:hover {
    border-color: #64748b;
  }
  .more svg {
    transition: transform 0.2s ease;
  }
  .more[aria-expanded="true"] svg {
    transform: rotate(180deg);
  }
  /* Compatibilité : une icône par point, à la couleur de son état. */
  .ticks {
    margin: 10px 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 4px;
  }
  .ticks li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 0;
    border: none;
    background: none;
    font-size: 13px;
    line-height: 1.6;
    color: #8fb3c4;
  }
  .ticks .icon {
    display: flex;
    flex: none;
    margin-top: 3px;
    color: var(--state);
  }
  /* Choix d'une pièce : libellé, modèle, état, prix, lien, sur une ligne. */
  .choice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #1e293b;
    font-size: 14px;
  }
  .choice .k {
    width: 110px;
    font-size: 12px;
    color: #64748b;
  }
  .choice .name {
    font-weight: 600;
    color: #cdeef6;
  }
  .choice .pill {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
    background: #1e293b;
    color: #8fb3c4;
  }
  .choice .meta {
    margin: 0;
  }
  .choice a {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 600;
    padding: 3px 12px;
    border-radius: 999px;
    background: rgb(var(--accent-rgb) / 0.1);
    color: var(--accent-light);
    text-decoration: none;
  }
  .choice a:hover {
    background: rgb(var(--accent-rgb) / 0.2);
  }
  /* À acheter avec : nom, prix, lien, sur une ligne. */
  .also {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #1e293b;
    font-size: 13px;
    color: #cdeef6;
  }
  .also .meta {
    margin: 0;
  }
  .also a {
    font-size: 12px;
    font-weight: 600;
    padding: 3px 12px;
    border-radius: 999px;
    background: rgb(var(--accent-rgb) / 0.1);
    color: var(--accent-light);
    text-decoration: none;
  }
  .also a:hover {
    background: rgb(var(--accent-rgb) / 0.2);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
  .links > a {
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
  .links > a,
  .also a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .links > a {
    ${glowHover}
  }
`;

const Note = styled.p`
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #64748b;
`;

/** Bouton « Comparer les modèles » et la liste qu'il ouvre. */
function MoreModels({ label, models }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="more"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="m3 4.5 3 3 3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <div style={{ flexBasis: "100%" }}>
          <GpuModels models={models} />
        </div>
      )}
    </>
  );
}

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
                {p.checks?.length > 0 && p.checks.every((c) => c.state) && (
                  <ul className="ticks">
                    {p.checks.map((c) => (
                      <li key={c.id} style={{ "--state": STATE_COLORS[c.state] }}>
                        <span className="icon">
                        <Info icon={<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
                          <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
                          <path
                            d={c.state === "ok" ? "M5 8.2l2 2 4-4.4" : "M6.4 6.4a1.7 1.7 0 1 1 2.4 1.6c-.5.3-.8.6-.8 1.2M8 11.2h.01"}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>}>{t.states[c.state]}</Info>
                        </span>
                        <span>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {p.checks?.length > 0 && !p.checks.every((c) => c.state) && <div className="before">{t.before}</div>}
                {p.checks?.length > 0 && !p.checks.every((c) => c.state) && (
                  <ul className="checks">
                    {p.checks.map((c) =>
                      typeof c === "string" ? (
                        <li key={c}>{c}</li>
                      ) : (
                        <li
                          key={c.id}
                          className={c.state}
                          style={{ "--state": STATE_COLORS[c.state] }}
                        >
                          {c.label}
                        </li>
                      ),
                    )}
                  </ul>
                )}
                {/* Meilleur choix, et second choix vendu neuf. */}
                {p.choices?.map((c) => (
                  <div className="choice" key={c.id}>
                    <span className="k">{t.choice[c.id]}</span>
                    <span className="name">{c.model}</span>
                    <span className="pill">{c.used ? t.used : t.new}</span>
                    {c.price && <span className="meta">{t.range(c.price)}</span>}
                    {shopLinks(c.query).map((l) => (
                      <a
                        key={l.shop}
                        href={l.url}
                        target="_blank"
                        rel={AFFILIATE ? "sponsored noreferrer" : "noreferrer"}
                      >
                        {t.on(l.shop)}
                        <Arrow />
                      </a>
                    ))}
                  </div>
                ))}
                {!p.choices && (
                <div className="links">
                  {shopLinks(p.query).map((l) => (
                    <a
                      key={l.shop}
                      href={l.url}
                      target="_blank"
                      rel={AFFILIATE ? "sponsored noreferrer" : "noreferrer"}
                    >
                      {t.on(l.shop)}
                        <Arrow />
                    </a>
                  ))}
                  {p.models?.length > 1 && (
                    <MoreModels label={t.models} models={p.models} />
                  )}
                </div>
                )}
                {/* À acheter avec : une ligne par pièce, son prix, son lien. */}
                {p.also?.map((a) => (
                  <div className="also" key={a.id}>
                    <span className="name">{a.name}</span>
                    {a.price && <span className="meta">{t.range(a.price)}</span>}
                    {shopLinks(a.query).map((l) => (
                      <a
                        key={l.shop}
                        href={l.url}
                        target="_blank"
                        rel={AFFILIATE ? "sponsored noreferrer" : "noreferrer"}
                      >
                        {t.on(l.shop)}
                        <Arrow />
                      </a>
                    ))}
                  </div>
                ))}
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
