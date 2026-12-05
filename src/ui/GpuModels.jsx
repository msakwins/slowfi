// ─────────────────────────────────────────────────────────────────────────────
// Cartes graphiques à comparer, ouvertes sous la suggestion : une ligne par
// modèle, de la moins chère à la plus puissante, avec le gain sur la carte
// actuelle, le budget, l'alimentation demandée, et ce qui coince sur ce PC.
// La pastille de chaque ligne prend la couleur du point le plus grave.
// ─────────────────────────────────────────────────────────────────────────────
import React from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";
import { shopLinks, AFFILIATE } from "../lib/shopLinks.js";

const TEXT = {
  fr: {
    model: "Modèle",
    gain: "Gain",
    budget: "Budget",
    psu: "Alimentation",
    price: ([a, b]) => `${a} à ${b} €`,
    search: (m, shop) => `Rechercher ${m} sur ${shop}`,
  },
  en: {
    model: "Model",
    gain: "Gain",
    budget: "Budget",
    psu: "Power supply",
    price: ([a, b]) => `€${a} to €${b}`,
    search: (m, shop) => `Search ${m} on ${shop}`,
  },
};

export const STATE_COLORS = {
  ok: "#4ade80",
  check: "#64748b",
  warn: "#fbbf24",
  block: "#f87171",
};

const Table = styled.div`
  margin-top: 14px;
  display: grid;
  font-size: 13px;

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1.8fr) 0.6fr 1fr 0.8fr auto;
    gap: 12px;
    align-items: baseline;
    padding: 10px 10px;
    border-top: 1px solid #1e293b;
  }
  .head {
    border-top: none;
    padding-top: 0;
    padding-bottom: 6px;
    font-size: 12px;
    color: #64748b;
  }
  /* Le modèle conseillé : la ligne teintée. */
  .pick {
    background: rgb(var(--accent-rgb) / 0.08);
    border-radius: 8px;
    border-top-color: transparent;
  }
  .pick + .row {
    border-top-color: transparent;
  }
  .name {
    color: #cdeef6;
    font-weight: 600;
    display: flex;
    gap: 8px;
    align-items: baseline;
  }
  .dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    transform: translateY(-1px);
  }
  .issues {
    grid-column: 1 / -1;
    margin: -6px 0 0 16px;
    font-size: 12px;
  }
  .num {
    color: #cdeef6;
    font-variant-numeric: tabular-nums;
  }
  .muted {
    color: #8fb3c4;
    font-variant-numeric: tabular-nums;
  }
  /* Recherche du modèle : une loupe dans une pastille. */
  .search {
    align-self: center;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 1px solid rgb(var(--accent-rgb) / 0.6);
    color: var(--accent-light);
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  .search:hover {
    background: rgb(var(--accent-rgb) / 0.15);
    border-color: var(--accent);
  }
  @media (max-width: 520px) {
    .row {
      grid-template-columns: minmax(0, 1.8fr) 0.6fr 1fr auto;
    }
    .psu {
      display: none;
    }
  }
`;

/**
 * @param {{ models: { model:string, query:string, gain:string|null,
 *   price:[number,number], psu:number, pick:boolean, state:string,
 *   checks:{id:string,state:string,label:string}[] }[] }} props
 */
export default function GpuModels({ models }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  return (
    <Table>
      <div className="row head">
        <span>{t.model}</span>
        <span>{t.gain}</span>
        <span>{t.budget}</span>
        <span className="psu">{t.psu}</span>
        <span />
      </div>
      {models.map((m) => {
        const issues = m.checks.filter(
          (c) => c.state === "warn" || c.state === "block",
        );
        const [shop] = shopLinks(m.query);
        return (
          <div key={m.model} className={m.pick ? "row pick" : "row"}>
            <span className="name">
              <span
                className="dot"
                style={{ background: STATE_COLORS[m.state] }}
              />
              {m.model}
            </span>
            <span className="num">{m.gain ?? "—"}</span>
            <span className="muted">{t.price(m.price)}</span>
            <span className="muted psu">{m.psu} W</span>
            {shop ? (
              <a
                className="search"
                href={shop.url}
                target="_blank"
                rel={AFFILIATE ? "sponsored noreferrer" : "noreferrer"}
                aria-label={t.search(m.model, shop.shop)}
                title={t.search(m.model, shop.shop)}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="m10.5 10.5 3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </a>
            ) : (
              <span />
            )}
            {issues.length > 0 && (
              <span className="issues">
                {issues.map((c, i) => (
                  <span key={c.id} style={{ color: STATE_COLORS[c.state] }}>
                    {i > 0 && " · "}
                    {c.label}
                  </span>
                ))}
              </span>
            )}
          </div>
        );
      })}
    </Table>
  );
}
