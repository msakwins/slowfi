// ─────────────────────────────────────────────────────────────────────────────
// Chaque élément de la connexion, actuel et maximal : la carte Wi-Fi face à
// une carte de la génération de la box, la liaison et le débit Wi-Fi face au
// maximum de la carte, l'Ethernet face au port. La ligne de l'élément qui
// freine est colorée.
// ─────────────────────────────────────────────────────────────────────────────
import React from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";
import { genMax } from "../lib/maxSpeed.js";
import { recommendWifiCard } from "../lib/wifiUpgrade.js";
import PartsToBuy from "./PartsToBuy.jsx";

const TEXT = {
  fr: {
    current: "Actuel",
    maximum: "Maximal",
    card: "Carte Wi-Fi",
    router: "Box",
    link: "Liaison Wi-Fi",
    real: "Débit Wi-Fi",
    port: "Port Ethernet",
    signal: (v) => `Signal : ${v} dBm`,
  },
  en: {
    current: "Current",
    maximum: "Maximum",
    card: "Wi-Fi card",
    router: "Router",
    link: "Wi-Fi link",
    real: "Wi-Fi speed",
    port: "Ethernet port",
    signal: (v) => `Signal: ${v} dBm`,
  },
};

const Table = styled.table`
  width: 100%;
  margin-top: 20px;
  border-collapse: collapse;
  font-size: 14px;
  line-height: 1.5;

  th {
    padding: 0 0 6px;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #8fb3c4;
    text-align: right;
  }
  td {
    padding: 9px 0;
    border-top: 1px solid #111a2e;
    color: #cdeef6;
    text-align: right;
    vertical-align: baseline;
  }
  td:first-child {
    text-align: left;
  }
  th + th,
  td + td {
    width: 26%;
  }
  .sub {
    display: block;
    font-size: 13px;
    color: #64748b;
  }
  /* L'élément qui freine. */
  tr.slow td {
    color: #fbbf24;
  }
`;

/** « Wi-Fi 6E » quand la carte Wi-Fi 6 prend en charge le 6 GHz. */
const genName = (gen, sixGhz) =>
  `Wi-Fi ${gen}${gen === 6 && sixGhz ? "E" : ""}`;

/**
 * @param {{ max: ReturnType<typeof import("../lib/maxSpeed.js").maxSpeed> }} props
 */
export default function MaxSpeed({ max }) {
  const { lang } = useLang();
  const t = TEXT[lang];
  const locale = lang === "fr" ? "fr-FR" : "en-GB";
  // 1 000 Mb/s et plus : en Gb/s (« 1,7 Gb/s »).
  const speed = (v) =>
    v == null
      ? "—"
      : v >= 1000
        ? `${(v / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} Gb/s`
        : `${Math.round(v).toLocaleString(locale)} Mb/s`;
  const withSpeed = (gen, mbps) =>
    mbps != null ? `${gen} · ${speed(mbps)}` : gen;
  const { card, router, port } = max;

  // La carte au mieux : une carte de la génération de la box, si elle est
  // plus récente.
  const better = card && router && router.gen > card.gen ? router.gen : null;

  const rows = [
    card && {
      key: "card",
      name: t.card,
      sub: card.name,
      current: withSpeed(genName(card.gen, card.sixGhz), card.mbps),
      max: better
        ? withSpeed(genName(better), genMax(better))
        : withSpeed(genName(card.gen, card.sixGhz), card.mbps),
    },
    router && {
      key: "router",
      name: t.router,
      sub: router.ssid,
      current: genName(router.gen),
      max: genName(router.gen),
    },
    max.link != null && {
      key: "link",
      name: t.link,
      sub: max.rssi != null ? t.signal(max.rssi) : null,
      current: speed(max.link),
      max: speed(card?.mbps ?? max.link),
    },
    max.real != null && {
      key: "real",
      name: t.real,
      current: speed(max.real),
      max: speed(max.nearReal ?? max.real),
    },
    port && {
      key: "port",
      name: t.port,
      sub: port.name,
      current: "—",
      max: speed(max.portReal),
    },
  ].filter(Boolean);

  return (
    <>
      <Table>
        <thead>
          <tr>
            <th />
            <th>{t.current}</th>
            <th>{t.maximum}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              className={r.key === max.slowest ? "slow" : undefined}
            >
              <td>
                {r.name}
                {r.sub && <span className="sub">{r.sub}</span>}
              </td>
              <td>{r.current}</td>
              <td>{r.max}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      {/* Carte Wi-Fi de la génération de la box, si le PC peut la recevoir. */}
      <PartsToBuy parts={recommendWifiCard(max, lang)} kind="upgrades" />
    </>
  );
}
