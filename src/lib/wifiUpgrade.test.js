import { describe, it, expect } from "vitest";
import { recommendWifiCard, isCnvi } from "./wifiUpgrade.js";
import { parsePlatform } from "./maxSpeed.js";

const card = { name: "Intel Wireless-AC 9560 160MHz", gen: 5 };
const router = { gen: 7 };
const desktop = { build: 26300, cpu: "intel", laptop: false };

describe("carte Wi-Fi conseillée", () => {
  it("PC fixe Intel, box Wi-Fi 7 : carte PCIe Wi-Fi 7", () => {
    const [p] = recommendWifiCard({ card, router, platform: desktop });
    expect(p.title).toBe("Wi-Fi : carte PCIe Wi-Fi 7");
    expect(p.reason).toBe(
      "Carte actuelle : Intel Wireless-AC 9560 160MHz (Wi-Fi 5) · Box : Wi-Fi 7",
    );
    expect(p.checks).toEqual(["Emplacement PCIe x1 libre"]);
  });

  it("processeur AMD : puce MediaTek", () => {
    const [p] = recommendWifiCard({
      card,
      router,
      platform: { ...desktop, cpu: "amd" },
    });
    expect(p.title).toBe("Wi-Fi : carte PCIe Wi-Fi 7 (puce MediaTek)");
  });

  it("Windows antérieur à 24H2 : rien", () => {
    expect(
      recommendWifiCard({ card, router, platform: { ...desktop, build: 22631 } }),
    ).toEqual([]);
  });

  it("portable à carte CNVi : rien", () => {
    expect(
      recommendWifiCard({ card, router, platform: { ...desktop, laptop: true } }),
    ).toEqual([]);
  });

  it("portable à carte ordinaire : carte M.2", () => {
    const [p] = recommendWifiCard({
      card: { name: "Intel Wi-Fi 6 AX200 160MHz", gen: 6 },
      router,
      platform: { ...desktop, laptop: true },
    });
    expect(p.title).toBe("Wi-Fi : carte M.2 Wi-Fi 7 (BE200)");
  });

  it("PC inconnu : points à vérifier", () => {
    const [p] = recommendWifiCard({ card, router, platform: null });
    expect(p.checks).toEqual([
      "Windows 11 24H2 ou plus récent",
      "PC fixe",
      "Emplacement PCIe x1 libre",
      "Processeur Intel (AMD : puce MediaTek)",
    ]);
  });

  it("carte déjà à la génération de la box : rien", () => {
    expect(
      recommendWifiCard({ card: { ...card, gen: 7 }, router, platform: desktop }),
    ).toEqual([]);
  });

  it("reconnaît les cartes CNVi", () => {
    expect(isCnvi("Intel Wireless-AC 9560 160MHz")).toBe(true);
    expect(isCnvi("Killer Wi-Fi 6 AX1650i 160MHz")).toBe(true);
    expect(isCnvi("Intel Wi-Fi 6E AX210 160MHz")).toBe(false);
  });
});

describe("lecture du PC", () => {
  it("lit Windows, le processeur et le boîtier", () => {
    const raw =
      "SlowfiBuild   : 26300\nSlowfiCpu     : GenuineIntel\nSlowfiBattery : 0\nSlowfiChassis : 3\n";
    expect(parsePlatform(raw)).toEqual({
      build: 26300,
      cpu: "intel",
      laptop: false,
    });
  });

  it("portable : batterie ou boîtier portable", () => {
    expect(
      parsePlatform("SlowfiBattery : 1\nSlowfiChassis : 10\n").laptop,
    ).toBe(true);
  });

  it("rien de lu : null", () => {
    expect(parsePlatform("netsh only")).toBeNull();
  });
});

describe("phrase de gain", () => {
  it("carte Wi-Fi : du débit réel actuel à celui d'une carte Wi-Fi 7", () => {
    const [p] = recommendWifiCard({ card: { ...card, mbps: 1733 }, router, platform: desktop, nearReal: 867 });
    expect(p.gain).toBe(
      "Le remplacement de la carte Wi-Fi 5 par une carte Wi-Fi 7 permettrait de passer de 867 à environ 1 400 Mb/s.",
    );
  });
});
