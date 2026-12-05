import { describe, it, expect } from "vitest";
import {
  chipOf,
  boardSocket,
  cpuSocket,
  shortCpu,
  selectionChecks,
  selectionSteps,
  selectionGain,
  checkPart,
} from "./compat.js";

const GB = 1024 ** 3;
// Un PC AM4 de 2019 : Ryzen 5 3600, B450, DDR4, GTX 1060.
const pc = {
  gpu: "NVIDIA GeForce GTX 1060 6GB",
  cpu: { name: "AMD Ryzen 5 3600 6-Core Processor", threads: 12 },
  memory: [{ capacity: 8 * GB, type: "DDR4", formFactor: "DIMM" }, { capacity: 8 * GB, type: "DDR4", formFactor: "DIMM" }],
  board: "B450 TOMAHAWK MAX (MS-7C02)",
  firmware: "uefi",
};
const items = [
  { slot: "gpu", to: "RX 9070 16 Go", query: "RX 9070 16 Go" },
  { slot: "cpu", to: "Ryzen 5 9600X" },
  { slot: "board", to: "B650" },
  { slot: "memory", to: "32 Go DDR5" },
  { slot: "cooler", to: "AM5" },
];
const all = new Set(items.map((i) => i.slot));
const ids = (lines) => lines.map((l) => `${l.id}:${l.state}${l.add ? ">" + l.add : ""}`);

describe("supports", () => {
  it("lit le chipset d'un nom de carte mère", () => {
    expect(chipOf("ROG STRIX B550-F GAMING")).toBe("B550");
    expect(chipOf("PRIME B450M-A")).toBe("B450");
    expect(chipOf("MAG X870E TOMAHAWK")).toBe("X870");
    expect(chipOf("Z790 AORUS ELITE")).toBe("Z790");
    expect(chipOf("MS-7C91")).toBe(null);
  });
  it("donne le support d'un chipset", () => {
    expect(boardSocket("B450")).toBe("AM4");
    expect(boardSocket("B650")).toBe("AM5");
    expect(boardSocket("X870E")).toBe("AM5");
    expect(boardSocket("B660")).toBe("LGA 1700");
    expect(boardSocket("B250")).toBe("LGA 1151");
    expect(boardSocket("Z490")).toBe("LGA 1200");
    expect(boardSocket("Z890")).toBe("LGA 1851");
  });
  it("donne le support d'un processeur", () => {
    expect(cpuSocket("AMD Ryzen 5 3600 6-Core Processor")).toBe("AM4");
    expect(cpuSocket("Ryzen 7 9800X3D")).toBe("AM5");
    expect(cpuSocket("Intel(R) Core(TM) i5-10400F CPU @ 2.90GHz")).toBe("LGA 1200");
    expect(cpuSocket("13th Gen Intel(R) Core(TM) i5-13600K")).toBe("LGA 1700");
    expect(cpuSocket("Intel(R) Core(TM) Ultra 5 245K")).toBe("LGA 1851");
    expect(cpuSocket("AMD Ryzen 7 5800H with Radeon Graphics")).toBe(null);
  });
  it("raccourcit le nom du processeur", () => {
    expect(shortCpu("AMD Ryzen 5 3600 6-Core Processor")).toBe("Ryzen 5 3600");
    expect(shortCpu("13th Gen Intel(R) Core(TM) i5-13600K")).toBe("Core i5-13600K");
  });
});

describe("selectionChecks", () => {
  it("tout choisi : même support, même mémoire, port en PCIe 4.0", () => {
    const l = selectionChecks(pc, items, all);
    expect(l.find((x) => x.id === "socket")).toMatchObject({ state: "ok", title: "Processeur et carte mère", fact: "Le processeur sélectionné est compatible avec la carte mère sélectionnée" });
    expect(l.find((x) => x.id === "memory").fact).toBe("La mémoire sélectionnée est compatible avec la carte mère sélectionnée");
    expect(l.find((x) => x.id === "pcie").fact).toBe("La carte graphique sélectionnée fonctionnera presque à pleine vitesse sur la carte mère sélectionnée");
    expect(l.some((x) => x.state === "block")).toBe(false);
    expect(ids(l)).toContain("psu:check");
  });
  it("processeur sans carte mère : ne se monte pas, ajouter la carte mère", () => {
    const l = selectionChecks(pc, items, new Set(["cpu", "memory", "cooler"]));
    expect(l[0]).toMatchObject({ id: "socket", state: "block", add: "board" });
    expect(l[0].fact).toBe("Le processeur sélectionné est incompatible avec la carte mère actuelle");
  });
  it("carte mère sans mémoire : DDR4 actuelle sur AM5, ajouter la mémoire", () => {
    const l = selectionChecks(pc, items, new Set(["cpu", "board", "cooler"]));
    expect(ids(l)).toContain("memory:block>memory");
    expect(l.find((x) => x.id === "memory").fact).toBe("La mémoire actuelle est incompatible avec la carte mère sélectionnée");
  });
  it("AM4 vers AM5 : le ventirad garde ses trous", () => {
    const l = selectionChecks(pc, items, new Set(["cpu", "board", "memory"]));
    expect(ids(l)).toContain("cooler:check>cooler");
    expect(l.find((x) => x.id === "cooler").fact).toBe("Vérifier que le ventirad actuel est compatible AM5. Sinon, en acheter un compatible");
  });
  it("Intel vers AM5 : fixation différente, ajouter le ventirad", () => {
    const intel = { ...pc, cpu: { name: "Intel(R) Core(TM) i5-9400F CPU", threads: 6 }, board: "B360M" };
    const l = selectionChecks(intel, items, new Set(["cpu", "board", "memory"]));
    expect(ids(l)).toContain("cooler:block>cooler");
    expect(l.find((x) => x.id === "cooler").fact).toBe(
      "Le ventirad actuel ne se fixe pas sur la carte mère sélectionnée. Acheter un ventirad compatible AM5",
    );
  });
  it("carte graphique seule en x16 sur PCIe 3.0", () => {
    const l = selectionChecks(pc, items, new Set(["gpu"]));
    expect(l.find((x) => x.id === "pcie")).toMatchObject({
      state: "ok",
      fact: "La carte graphique sélectionnée fonctionnera presque à pleine vitesse sur la carte mère actuelle",
    });
  });
  it("carte x8 sur PCIe 3.0 : débit chiffré, ajouter la carte mère", () => {
    const x8 = [{ slot: "gpu", to: "RTX 5060 Ti 16 Go", query: "RTX 5060 Ti 16 Go" }, ...items.slice(1)];
    const l = selectionChecks(pc, x8, new Set(["gpu"]));
    expect(ids(l)).toContain("pcie:warn>board");
    expect(l.find((x) => x.id === "pcie").fact).toBe(
      "La carte graphique sélectionnée sera ralentie par la carte mère actuelle",
    );
  });
  it("carte puissante sur un vieux processeur : gains comparés", () => {
    const old = { ...pc, gpu: "NVIDIA GeForce GTX 1060 6GB", cpu: { name: "Intel(R) Core(TM) i5-8400 CPU @ 2.80GHz", threads: 6 }, board: "B360M" };
    const big = [{ slot: "gpu", to: "RX 9070 XT 16 Go", query: "RX 9070 XT 16 Go" }, { slot: "cpu", to: "Ryzen 5 9600X" }, { slot: "board", to: "B650" }];
    const l = selectionChecks(old, big, new Set(["gpu"]));
    expect(ids(l)).toContain("cpu:warn>cpu");
    expect(l.find((x) => x.id === "cpu").fact).toBe("Le processeur actuel ralentira la carte graphique sélectionnée (×2,5 au lieu de ×5,6)");
  });
  it("démarrage Legacy : bloquant pour une RTX, étape avant le montage", () => {
    const legacy = { ...pc, firmware: "bios" };
    const g = [{ slot: "gpu", to: "RTX 5070 12 Go", query: "RTX 5070 12 Go" }];
    expect(ids(selectionChecks(legacy, g, new Set(["gpu"])))).toContain("uefi:block");
    expect(selectionSteps(legacy, g, new Set(["gpu"])).find((s) => s.when === "before").texts[0]).toContain("MBR2GPT");
  });
});

describe("selectionSteps", () => {
  it("rangées par moment", () => {
    const st = selectionSteps(pc, items, all);
    expect(st.map((s) => s.when)).toEqual(["buy", "during", "after"]);
    expect(st[0].texts).toEqual(["Lire la puissance de l'alimentation.", "Mesurer la place pour la carte graphique."]);
    expect(st[1].texts).toEqual(["Remplacer processeur, carte mère, mémoire et ventirad ensemble."]);
    expect(st[2].texts).toEqual(["Installer le pilote AMD de la carte graphique."]);
  });
  it("Ryzen 5000 sur B450 : BIOS avant le montage", () => {
    const st = selectionSteps(pc, [{ slot: "cpu", to: "Ryzen 7 5700X3D" }], new Set(["cpu"]));
    expect(st).toEqual([{ when: "before", texts: ["Mettre à jour la carte mère depuis le site de son fabricant, avec l'ancien processeur encore en place."] }]);
  });
});

describe("selectionGain", () => {
  it("freiné par le processeur gardé", () => {
    const old = { ...pc, cpu: { name: "Intel(R) Core(TM) i5-8400 CPU", threads: 6 } };
    const full = selectionGain(old, items, all);
    const alone = selectionGain(old, items, new Set(["gpu"]));
    expect(alone).toBeLessThan(full);
  });
  it("sans carte choisie : null", () => {
    expect(selectionGain(pc, items, new Set(["cpu"]))).toBe(null);
  });
});

describe("checkPart", () => {
  it("lit une carte du catalogue dans un lien", () => {
    const r = checkPart("https://www.ldlc.com/fiche/PB00123-asus-prime-radeon-rx-9070-xt-oc-16go.html", pc);
    expect(r.name).toBe("Radeon RX 9070 XT 16 Go");
    expect(ids(r.lines)).toContain("pcie:ok");
  });
  it("ne prend pas la RTX 5070 pour une 5070 Ti", () => {
    expect(checkPart("RTX 5070 Ti", pc).name).toBe("GeForce RTX 5070 Ti 16 Go");
    expect(checkPart("RTX 5070", pc).name).toBe("GeForce RTX 5070 12 Go");
  });
  it("processeur d'un autre support : ne se monte pas", () => {
    const r = checkPart("AMD Ryzen 7 7800X3D", pc);
    expect(r.name).toBe("Ryzen 7 7800X3D");
    expect(r.lines[0]).toMatchObject({ state: "block", label: "Support AM5 : ne se monte pas sur la B450" });
  });
  it("Ryzen 5000 sur B450 : se monte, BIOS à mettre à jour", () => {
    const r = checkPart("Ryzen 7 5700X3D", pc);
    expect(ids(r.lines)).toEqual(["socket:ok", "bios:check"]);
  });
  it("carte mère AM5 avec la DDR4 actuelle", () => {
    const r = checkPart("https://www.amazon.fr/MSI-B650-GAMING-PLUS-WIFI/dp/B0C1234", pc);
    expect(r.name).toBe("Carte mère B650");
    expect(ids(r.lines)).toEqual(["socket:block", "memory:block"]);
  });
  it("mémoire", () => {
    expect(ids(checkPart("Kit 2x16 Go DDR4 3200", pc).lines)).toEqual(["type:ok"]);
    expect(checkPart("Kit 2x16 Go DDR4 3200", pc).name).toBe("32 Go DDR4");
    expect(ids(checkPart("32 Go DDR5 6000", pc).lines)).toEqual(["type:block"]);
  });
  it("non reconnu", () => {
    expect(checkPart("chaise de bureau", pc)).toBe(null);
  });
});

describe("checkPart : pièce pour une configuration sur mesure", () => {
  it("donne l'emplacement et le nom", () => {
    expect(checkPart("RTX 5070", pc).item).toMatchObject({ slot: "gpu", to: "GeForce RTX 5070 12 Go", price: [940, 1080] });
    expect(checkPart("Ryzen 7 7800X3D", pc).item).toMatchObject({ slot: "cpu", to: "Ryzen 7 7800X3D" });
    expect(checkPart("MSI B650 GAMING PLUS WIFI", pc).item).toMatchObject({ slot: "board", to: "B650" });
    expect(checkPart("Kit 2x16 Go DDR5", pc).item).toMatchObject({ slot: "memory", to: "32 Go DDR5" });
  });
  it("une configuration entière : processeur et carte mère AM5 sur DDR4, ventirad AM4 gardé", () => {
    const build = ["Ryzen 7 7800X3D", "B650", "RTX 5070"].map((x) => checkPart(x, pc).item);
    const l = selectionChecks(pc, build, new Set(build.map((b) => b.slot)));
    expect(ids(l)).toEqual(expect.arrayContaining(["memory:block", "cooler:check", "pcie:ok"]));
    expect(l.find((x) => x.id === "memory").add).toBeUndefined();
  });
});

describe("liens collés", () => {
  it("garde le lien du marchand, puis la recherche Amazon du même modèle", () => {
    const r = checkPart(
      "https://www.ldlc.com/informatique/pieces-informatique/carte-graphique-interne/c4684/+fv121-126519.html",
      pc,
      "fr",
      "RTX 5080 - Achat, guide & conseil - LDLC",
    );
    expect(r.item.to).toBe("GeForce RTX 5080 16 Go");
    expect(r.item.links.map((l) => l.shop)).toEqual(["LDLC", "Amazon"]);
    expect(r.item.links[0].url).toContain("ldlc.com");
  });
  it("un lien Amazon reste le seul lien", () => {
    const r = checkPart(
      "https://www.amazon.fr/Cartes-graphiques-NVIDIA-GeForce-RTX-5080/s?keywords=Cartes+graphiques&c=ts",
      pc,
    );
    expect(r.item.to).toBe("GeForce RTX 5080 16 Go");
    expect(r.item.links.map((l) => l.shop)).toEqual(["Amazon"]);
  });
  it("sans titre, un lien sans nom n'est pas reconnu", () => {
    expect(checkPart("https://www.ldlc.com/informatique/c4684/+fv121-126519.html", pc)).toBe(null);
  });
});
