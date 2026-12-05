import { describe, it, expect } from "vitest";
import {
  wifiGen,
  parseWifiCard,
  parseRouter,
  parseEthernetPorts,
  cardMax,
  maxSpeed,
  parseRssi,
} from "./maxSpeed.js";

const FR = `
    Nom                   : Wi-Fi
    Description            : Intel(R) Wireless-AC 9560 160MHz
    État                  : connecté
    SSID                  : Maison_5GHz
       Point d'accès d’identificateur SSID (Service Set Identifier)                 : 00:11:22:33:44:55
    Bande                   : 5 GHz
    Canal                : 100
    Type de radio             : 802.11ac
    Réception (Mbits/s)    : 780
    Transmission (Mbits/s)   : 936
    Signal                 : 69%
    Rssi                   : -62

Nom de l’interface : Wi-Fi

    Pilote                         : Intel(R) Wireless-AC 9560 160MHz
    Types de radios pris en charge : 802.11b 802.11g 802.11n 802.11a 802.11ac
    Nombre de bandes prises en charge : 2
                                2,4 GHz [ 0 mégahertz – 0 mégahertz]
                                5 GHz [ 0 mégahertz – 0 mégahertz]

SSID 1 : Voisin
    BSSID 1                 : aa:bb:cc:dd:ee:ff
         Type de radio         : 802.11n
SSID 2 : Maison_5GHz
    BSSID 1                 : 00:11:22:33:44:55
         Signal             : 69%
         Type de radio         : 802.11be
         Canal            : 100
{"InterfaceDescription":"Intel(R) Ethernet Connection (7) I219-V","ValidDisplayValues":["Auto Negotiation","10 Mbps Half Duplex","100 Mbps Full Duplex","1.0 Gbps Full Duplex"]}
`;

const EN = `
    Description            : Intel(R) Wi-Fi 6E AX211 160MHz
    State                  : connected
    SSID                   : Home
    AP BSSID               : 00:11:22:33:44:66
    Radio type             : 802.11ax
    Receive rate (Mbps)    : 1201
    Signal                 : 90%

    Driver                    : Intel(R) Wi-Fi 6E AX211 160MHz
    Radio types supported     : 802.11b 802.11g 802.11n 802.11a 802.11ac 802.11ax
    Number of supported bands : 3
                                2.4 GHz [ 0 MHz - 0 MHz]
                                5 GHz [ 0 MHz - 0 MHz]
                                6 GHz [ 0 MHz - 0 MHz]

SSID 1 : Home
    BSSID 1                 : 00:11:22:33:44:66
         Radio type         : 802.11ac
[{"InterfaceDescription":"Realtek PCIe 2.5GbE Family Controller","ValidDisplayValues":["Auto Negotiation","1.0 Gbps Full Duplex","2.5 Gbps Full Duplex"]},{"InterfaceDescription":"Realtek USB GbE","ValidDisplayValues":["1,0 Gbit/s Duplex intégral"]}]
`;

describe("maxSpeed", () => {
  it("lit la génération Wi-Fi", () => {
    expect(wifiGen("802.11ax")).toBe(6);
    expect(wifiGen("802.11be")).toBe(7);
    expect(wifiGen("inconnu")).toBe(null);
  });

  it("lit la carte, en français", () => {
    expect(parseWifiCard(FR)).toEqual({
      name: "Intel Wireless-AC 9560 160MHz",
      gen: 5,
      sixGhz: false,
    });
  });

  it("lit la carte et le 6 GHz, en anglais", () => {
    expect(parseWifiCard(EN)).toMatchObject({ gen: 6, sixGhz: true });
  });

  it("retrouve la box connectée parmi les réseaux voisins", () => {
    expect(parseRouter(FR)).toEqual({ gen: 7 });
    expect(parseRouter(EN)).toEqual({ gen: 5 });
  });

  it("lit la vitesse la plus haute de chaque port Ethernet", () => {
    expect(parseEthernetPorts(FR)).toEqual([
      { name: "Intel Ethernet Connection (7) I219-V", max: 1000 },
    ]);
    expect(parseEthernetPorts(EN).map((p) => p.max)).toEqual([2500, 1000]);
  });

  it("calcule le débit de lien maximal de la carte", () => {
    expect(cardMax({ name: "Intel Wireless-AC 9560 160MHz", gen: 5 })).toEqual({
      mbps: 1733,
      exact: true,
      streams: 2,
    });
    expect(cardMax({ name: "Intel Wi-Fi 7 BE200", gen: 7 })).toMatchObject({
      mbps: 5765,
      exact: true,
    });
    // Largeur inconnue : valeur courante, 2 antennes à 80 MHz.
    expect(cardMax({ name: "Carte inconnue", gen: 6 })).toEqual({
      mbps: 1201,
      exact: false,
      streams: 2,
    });
  });

  it("désigne la carte quand la box accepte mieux", () => {
    const m = maxSpeed(FR, { ssid: "Maison_5GHz", linkRate: 936, estimatedReal: 468 });
    expect(m.slowest).toBe("card");
    expect(m.wired).toBe(940);
    expect(m.port.max).toBe(1000);
  });

  it("désigne la box quand la carte accepte mieux", () => {
    const m = maxSpeed(EN, { ssid: "Home", linkRate: 1201, estimatedReal: 601 });
    expect(m.slowest).toBe("router");
    // Port 2,5 Gb/s : plus rapide que le Wi-Fi actuel.
    expect(m.wired).toBe(2350);
  });

  it("lit la puissance du signal", () => {
    expect(parseRssi(FR)).toBe(-62);
    expect(parseRssi("Signal : 80%")).toBe(null);
  });

  it("donne le débit réel attendu ici, près de la box et en Ethernet", () => {
    const m = maxSpeed(FR, { ssid: "Maison_5GHz", linkRate: 1053, estimatedReal: 527 });
    expect(m.rssi).toBe(-62);
    expect(m.real).toBe(527);
    expect(m.nearReal).toBe(867);
    expect(m.portReal).toBe(940);
  });

  it("ne dit rien sans aucune de ces lectures", () => {
    expect(maxSpeed("Signal : 80%", {})).toBe(null);
  });
});

import { narrowWidth, parseNeighbours, lowLinkCause } from "./maxSpeed.js";
import { diagnose } from "./diagnostic.js";

const BUSY = `
    SSID                   : Home
    AP BSSID               : 00:11:22:33:44:66
    Radio type             : 802.11ac
    Receive rate (Mbps)    : 260
    Signal                 : 85%

    Driver                    : Intel(R) Wireless-AC 9560
    Radio types supported     : 802.11b 802.11g 802.11n 802.11a 802.11ac

SSID 1 : Home
    BSSID 1                 : 00:11:22:33:44:66
         Channel            : 36
SSID 2 : A
    BSSID 1                 : aa:00:00:00:00:01
         Channel            : 40
SSID 3 : B
    BSSID 1                 : aa:00:00:00:00:02
         Channel            : 36
    BSSID 2                 : aa:00:00:00:00:03
         Channel            : 44
SSID 4 : C
    BSSID 1                 : aa:00:00:00:00:04
         Channel            : 149
`;

describe("Wi-Fi lent avec un bon signal", () => {
  it("reconnaît un canal étroit à son débit", () => {
    expect(narrowWidth(144, 4)).toBe(20);
    expect(narrowWidth(173, 5)).toBe(20);
    expect(narrowWidth(400, 5)).toBe(40);
    expect(narrowWidth(260, 5)).toBeNull();
  });

  it("compte les voisins sur le canal de la box", () => {
    expect(parseNeighbours(BUSY)).toEqual({ channel: 36, busy: 3, free: 52 });
  });

  it("donne la cause et le maximum", () => {
    expect(lowLinkCause(FR.replace(": 780", ": 173"), { radio: "802.11ac", linkRate: 173 })).toMatchObject({
      max: 867,
      cause: "narrow",
      width: 20,
      wide: 80,
      ratio: 4,
    });
    expect(lowLinkCause(BUSY, { radio: "802.11ac", linkRate: 260 })).toMatchObject({ cause: "busy", busy: 3 });
  });

  it("écrit le constat", () => {
    const f = diagnose({ radio: "802.11ac", channel: 36, signal: 85, rx: 173 }).findings[0];
    expect(f.title).toBe("Le Wi-Fi tourne à 173 Mb/s sur 867 Mb/s possibles");
    expect(f.detail).toBe(
      "La box envoie le Wi-Fi sur un canal de 20 MHz, quatre fois plus étroit que ce que la carte Wi-Fi accepte.",
    );
    expect(f.fix).toBe("Dans les réglages Wi-Fi 5 GHz de la box, régler la largeur de canal sur 80 MHz");
    const b = diagnose({ radio: "802.11ac", channel: 36, signal: 85, rx: 260 }, BUSY).findings[0];
    expect(b.detail).toBe("Trois réseaux voisins utilisent le même canal que la box (canal 36).");
    expect(b.fix).toBe("Dans les réglages Wi-Fi 5 GHz de la box, choisir un autre canal, par exemple 52");
  });
});
