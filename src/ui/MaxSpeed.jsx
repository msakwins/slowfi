// ─────────────────────────────────────────────────────────────────────────────
// Débit maximum possible, dans les détails de la connexion : ce que chaque
// élément accepte, du PC jusqu'à internet, puis le point le plus lent.
// ─────────────────────────────────────────────────────────────────────────────
import React from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";

const TEXT = {
  fr: {
    title: "Débit maximum possible",
    intro: "Ce que chaque élément accepte, du PC jusqu'à internet",
    card: "Carte Wi-Fi",
    router: "Box",
    link: "Liaison actuelle",
    port: "Port Ethernet du PC",
    plan: "Abonnement",
    upTo: (v) => `jusqu'à ${v} Mb/s`,
    usual: "2 antennes, valeur courante",
    announced: (g) => `${g} annoncé`,
    real: (link, real) => `${link} Mb/s, environ ${real} Mb/s réels`,
    unreadable: "Non lisible depuis le PC",
    lastTest: (v) => `dernier test ${v} Mb/s`,
    slowest: "Le point le plus lent :",
    slowCard: (c, r) => `la carte Wi-Fi du PC (${c}), la box accepte le ${r}.`,
    slowRouter: (r, c) =>
      `la box (${r}), la carte Wi-Fi du PC accepte le ${c}.`,
    slowLink: "la liaison Wi-Fi.",
    wired: (v, port) =>
      `En Ethernet, jusqu'à environ ${v} Mb/s réels, la limite du port ${port} du PC.`,
  },
  en: {
    title: "Maximum possible speed",
    intro: "What each part accepts, from the PC to the internet",
    card: "Wi-Fi card",
    router: "Router",
    link: "Current link",
    port: "PC Ethernet port",
    plan: "Internet plan",
    upTo: (v) => `up to ${v} Mb/s`,
    usual: "2 antennas, usual figure",
    announced: (g) => `${g} advertised`,
    real: (link, real) => `${link} Mb/s, about ${real} Mb/s real`,
    unreadable: "Not readable from the PC",
    lastTest: (v) => `last test ${v} Mb/s`,
    slowest: "The slowest point:",
    slowCard: (c, r) => `the PC's Wi-Fi card (${c}); the router accepts ${r}.`,
    slowRouter: (r, c) =>
      `the router (${r}); the PC's Wi-Fi card accepts ${c}.`,
    slowLink: "the Wi-Fi link.",
    wired: (v, port) =>
      `Over Ethernet, up to about ${v} Mb/s real, the limit of the PC's ${port} port.`,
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

const Intro = styled.p`
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: #64748b;
  max-width: 62ch;
`;

const List = styled.ul`
  margin: 12px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 16px;
    padding: 9px 0;
    border-top: 1px solid #111a2e;
    font-size: 14px;
    line-height: 1.5;
  }
  .name {
    color: #cdeef6;
  }
  .sub {
    display: block;
    font-size: 13px;
    color: #64748b;
  }
  .value {
    color: #cdeef6;
    text-align: right;
  }
  .muted {
    color: #8fb3c4;
  }
`;

const Conclusion = styled.p`
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: #cdeef6;
  max-width: 62ch;

  strong {
    font-weight: 600;
  }
  span {
    display: block;
    color: #8fb3c4;
  }
`;

/** « Wi-Fi 6E » quand la carte Wi-Fi 6 prend en charge le 6 GHz. */
const genName = (gen, sixGhz) =>
  `Wi-Fi ${gen}${gen === 6 && sixGhz ? "E" : ""}`;

/**
 * @param {{ max: ReturnType<typeof import("../lib/maxSpeed.js").maxSpeed>, download?: number|null }} props
 */
export default function MaxSpeed({ max, download }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  const num = (v) =>
    Math.round(v).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB");
  const gbps = (mbps) =>
    mbps >= 1000
      ? `${(mbps / 1000).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB")} Gb/s`
      : `${num(mbps)} Mb/s`;
  const { card, router, port } = max;
  const cardGen = card ? genName(card.gen, card.sixGhz) : null;
  const routerGen = router ? genName(router.gen) : null;

  return (
    <section>
      <Head>{t.title}</Head>
      <Intro>{t.intro}</Intro>
      <List>
        {card && (
          <li>
            <span className="name">
              {t.card}
              {card.name && <span className="sub">{card.name}</span>}
            </span>
            <span className="value">
              {cardGen}
              {card.mbps != null && ` · ${t.upTo(num(card.mbps))}`}
              {card.mbps != null && !card.exact && (
                <span className="sub">{t.usual}</span>
              )}
            </span>
          </li>
        )}
        {router && (
          <li>
            <span className="name">
              {t.router}
              {router.ssid && <span className="sub">{router.ssid}</span>}
            </span>
            <span className="value">{t.announced(routerGen)}</span>
          </li>
        )}
        {max.link != null && (
          <li>
            <span className="name">{t.link}</span>
            <span className="value">
              {t.real(num(max.link), num(max.real))}
            </span>
          </li>
        )}
        {port && (
          <li>
            <span className="name">
              {t.port}
              <span className="sub">{port.name}</span>
            </span>
            <span className="value">{t.upTo(num(port.max))}</span>
          </li>
        )}
        <li>
          <span className="name">{t.plan}</span>
          <span className="value muted">
            {t.unreadable}
            {download != null && `, ${t.lastTest(num(download))}`}
          </span>
        </li>
      </List>
      <Conclusion>
        <strong>{t.slowest}</strong>{" "}
        {max.slowest === "card"
          ? t.slowCard(cardGen, routerGen)
          : max.slowest === "router"
            ? t.slowRouter(routerGen, cardGen)
            : t.slowLink}
        {max.wired != null && port && (
          <span>{t.wired(num(max.wired), gbps(port.max))}</span>
        )}
      </Conclusion>
    </section>
  );
}
