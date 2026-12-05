import { describe, it, expect } from "vitest";
import { upgradePlan, cpuCap, yearsFor } from "./upgradePlan.js";

const GB = 1024 ** 3;
const pc = {
  gpu: "NVIDIA GeForce GTX 1060 6GB",
  cpu: { name: "AMD Ryzen 5 3600 6-Core Processor", threads: 12 },
  memory: [
    { capacity: 8 * GB, type: "DDR4", formFactor: "DIMM" },
    { capacity: 8 * GB, type: "DDR4", formFactor: "DIMM" },
  ],
  board: "B450M DS3H",
  firmware: "uefi",
};
const byId = (plan, id) => plan.find((s) => s.id === id);

describe("niveau de processeur", () => {
  it("par génération", () => {
    expect(cpuCap("Intel(R) Core(TM) i5-8400 CPU")).toBe(25);
    expect(cpuCap("Intel(R) Core(TM) i5-10400F")).toBe(45);
    expect(cpuCap("12th Gen Intel(R) Core(TM) i5-12400F")).toBe(70);
    expect(cpuCap("AMD Ryzen 5 3600 6-Core Processor")).toBe(45);
    expect(cpuCap("AMD Ryzen 7 5800X3D")).toBe(70);
  });
});

describe("scénarios", () => {
  it("1080p, Ryzen 5 3600 : carte x16 de 16 Go, sans carte mère", () => {
    const plan = upgradePlan(pc, "gaming1080");
    const b = byId(plan, "balanced");
    expect(b.items.map((i) => i.to)).toEqual(["Radeon RX 9060 XT 16 Go"]);
    expect(b.years).toBe(4);
  });
  it("aucune carte de 8 Go", () => {
    const plan = upgradePlan(pc, "gaming1080");
    const all = plan.flatMap((s) => s.items.map((i) => i.to));
    expect(all.some((n) => / 8 Go$/.test(n))).toBe(false);
  });
  it("1440p : 32 Go de mémoire au petit budget", () => {
    const s = byId(upgradePlan(pc, "gaming1440"), "small");
    expect(s.items.map((i) => i.to)).toEqual(["32 Go DDR4"]);
  });
  it("1440p avec un Ryzen 5 3600 : pas de scénario équilibré", () => {
    const b = byId(upgradePlan(pc, "gaming1440"), "balanced");
    expect(b.items).toEqual([]);
    expect(b.empty).toBe("cpu");
  });
  it("ancien processeur 4 threads : seulement le complet", () => {
    const old = { ...pc, cpu: { name: "Intel(R) Core(TM) i5-4590 CPU", threads: 4 } };
    const plan = upgradePlan(old, "gaming1080");
    expect(byId(plan, "small").empty).toBe("old");
    expect(byId(plan, "balanced").empty).toBe("cpu");
    expect(byId(plan, "complete").items.length).toBeGreaterThan(3);
  });
  it("complet : plateforme, carte et total", () => {
    const c = byId(upgradePlan(pc, "gaming1080"), "complete");
    expect(c.items.map((i) => i.slot)).toEqual(["gpu", "cpu", "board", "memory", "cooler"]);
    expect(c.total[0]).toBeGreaterThan(700);
  });
  it("usage courant : pas d'équilibré, complet sans carte", () => {
    const plan = upgradePlan(pc, "office");
    expect(byId(plan, "balanced")).toBeUndefined();
    expect(byId(plan, "complete").items.some((i) => i.slot === "gpu")).toBe(false);
  });
  it("portable : seulement le petit budget", () => {
    const plan = upgradePlan({ ...pc, laptop: true }, "gaming1080");
    expect(plan.map((s) => s.id)).toEqual(["small"]);
  });
  it("durée selon la marge", () => {
    expect(yearsFor({ model: "Radeon RX 9070 XT", vram: 16 }, "gaming1440")).toBe(4);
  });
});

import { performanceLevels } from "./upgradePlan.js";

describe("curseur de performances", () => {
  it("GTX 1060, Ryzen 5 3600 : Essentiel, ×3, ×4, Max", () => {
    const l = performanceLevels(pc);
    expect(l.map((x) => x.label)).toEqual([null, "×3", "×4", "Max"]);
    const x2 = l[1];
    expect(x2.items[0].to).toBe("Radeon RX 9060 XT 16 Go");
    expect(x2.items).toHaveLength(1);
    expect(x2.unlocks).toBe("1080");
    const max = l.find((x) => x.id === "max");
    expect(max.items[0].to).toBe("GeForce RTX 5080 16 Go");
    expect(max.items.map((i) => i.to)).toContain("Ryzen 7 9800X3D");
    expect(max.unlocks).toBe("4k");
  });
  it("ancien processeur : la plateforme vient avec la carte", () => {
    const old = { ...pc, cpu: { name: "Intel(R) Core(TM) i5-8400 CPU", threads: 6 } };
    const x2 = performanceLevels(old)[1];
    expect(x2.items.map((i) => i.slot)).toContain("cpu");
  });
  it("jusqu'à trois options par palier, de la moins chère, chacune avec une autre carte", () => {
    const user = { ...pc, cpu: { name: "Intel(R) Core(TM) i5-9400F CPU @ 2.90GHz", threads: 6 }, board: "TUF B360-PRO GAMING (WI-FI)", gpu: "NVIDIA GeForce GTX 1660 Ti" };
    const levels = performanceLevels(user, [], "fr");
    const x3 = levels.find((l) => l.id === "x3");
    const cards = x3.options.map((o) => o.items[0].to);
    expect(cards).toEqual(["Radeon RX 9070 16 Go", "GeForce RTX 5070 12 Go"]);
    expect(x3.items).toEqual(x3.options[0].items);
    for (const l of levels.slice(1)) {
      expect(l.options.length).toBeLessThanOrEqual(3);
      expect(new Set(l.options.map((o) => Math.floor(o.mult))).size).toBe(1);
      const totals = l.options.map((o) => o.total[0]);
      expect(totals).toEqual([...totals].sort((a, b) => a - b));
    }
    expect(levels.at(-1).options.map((o) => o.items[0].to)).toEqual(["GeForce RTX 5080 16 Go"]);
  });
  it("Essentiel : le processeur plus rapide sur la même carte mère", () => {
    const l = performanceLevels(pc, [{ id: "cpu", query: "Core i7-9700", price: null }]);
    expect(l[0].items.find((i) => i.slot === "cpu").to).toBe("Core i7-9700");
  });
  it("portable : Essentiel seulement", () => {
    expect(performanceLevels({ ...pc, laptop: true }).map((x) => x.id)).toEqual(["essential"]);
  });
});
