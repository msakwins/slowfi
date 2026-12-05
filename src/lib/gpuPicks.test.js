import { describe, it, expect } from "vitest";
import { pcieGen, gpuChecks, gpuChoices, GPU_CATALOG } from "./gpuPicks.js";

const card = (m) => GPU_CATALOG.find((c) => c.model === m);
const state = (checks, id) => checks.find((c) => c.id === id)?.state;

describe("version PCIe d'après la carte mère", () => {
  it("AMD", () => {
    expect(pcieGen("B450M DS3H")).toBe(3);
    expect(pcieGen("PRIME A520M-K")).toBe(3);
    expect(pcieGen("ROG STRIX B550-F GAMING")).toBe(4);
    expect(pcieGen("TUF GAMING X570-PLUS (WI-FI)")).toBe(4);
    expect(pcieGen("B650 AORUS ELITE AX")).toBe(4);
  });
  it("Intel", () => {
    expect(pcieGen("PRIME Z390-A")).toBe(3);
    expect(pcieGen("H310M S2H")).toBe(3);
    expect(pcieGen("MAG B660M MORTAR")).toBe(4);
    expect(pcieGen("Z97-A")).toBe(3);
  });
  it("inconnue", () => {
    expect(pcieGen("0KWVT8")).toBeNull();
    expect(pcieGen(null)).toBeNull();
  });
});

describe("compatibilité d'une carte", () => {
  it("RTX 50 en démarrage Legacy : bloquant", () => {
    const c = gpuChecks(card("GeForce RTX 5060"), { firmware: "bios" });
    expect(state(c, "uefi")).toBe("block");
  });
  it("carte x8 sur PCIe 3.0 : performances réduites", () => {
    const c = gpuChecks(card("GeForce RTX 5060"), { board: "B450M DS3H", firmware: "uefi" });
    expect(state(c, "pcie")).toBe("warn");
    expect(state(c, "uefi")).toBe("ok");
  });
  it("carte x16 sur PCIe 3.0 : sans perte", () => {
    const c = gpuChecks(card("Radeon RX 9070"), { board: "B450M DS3H" });
    expect(state(c, "pcie")).toBe("ok");
    expect(state(c, "uefi")).toBeUndefined();
  });
  it("ancien processeur : limitant", () => {
    const c = gpuChecks(card("GeForce RTX 5070"), {
      cpu: { name: "Intel(R) Core(TM) i5-8400 CPU @ 2.80GHz", threads: 6 },
    });
    expect(state(c, "cpu")).toBe("warn");
  });
  it("alimentation et longueur toujours à vérifier", () => {
    const c = gpuChecks(card("GeForce RTX 5070"), {});
    expect(c.find((x) => x.id === "psu").label).toBe("Alimentation 650 W");
    expect(state(c, "length")).toBe("check");
  });
});

describe("cartes à comparer", () => {
  it("1080p depuis une GTX 1060 : six cartes, gain et conseillée", () => {
    const list = gpuChoices({ gpu: "NVIDIA GeForce GTX 1060 6GB" }, 22, "GeForce RTX 5060");
    expect(list).toHaveLength(6);
    expect(list[0].model).toBe("Intel Arc B580 12 Go");
    expect(list.find((m) => m.pick).model).toBe("GeForce RTX 5060 8 Go");
    expect(list.find((m) => m.pick).gain).toBe("×2,7");
  });
  it("1440p : seulement les cartes du niveau demandé", () => {
    const list = gpuChoices({ gpu: "NVIDIA GeForce RTX 3060" }, 40, null);
    expect(list.map((m) => m.model)).toEqual([
      "GeForce RTX 5070 12 Go",
      "Radeon RX 9070 16 Go",
      "Radeon RX 9070 XT 16 Go",
      "GeForce RTX 5070 Ti 16 Go",
      "GeForce RTX 5080 16 Go",
    ]);
  });
});
