import { describe, it, expect } from "vitest";
import {
  latestFromAsus,
  isLatestBios,
  canLookupBios,
  isBiosModel,
} from "./biosLookup.js";

// Extrait de la réponse ASUS (GetPDBIOS), réduit.
const ASUS = {
  Result: {
    Obj: [
      {
        Name: "BIOS",
        Files: [
          { Version: "2901", ReleaseDate: "2021/07/24", IsRelease: "1" },
          {
            Version: "3101",
            ReleaseDate: "2021/10/28",
            IsRelease: "1",
            DownloadUrl: { Global: "https://dlcdnets.asus.com/x.ZIP" },
          },
        ],
      },
      {
        Name: "BIOS Utilities",
        Files: [{ Version: "9999", ReleaseDate: "2024/01/01" }],
      },
    ],
  },
};

describe("dernier BIOS ASUS", () => {
  it("garde la version la plus récente de la rubrique BIOS", () => {
    expect(latestFromAsus(ASUS)).toEqual({
      version: "3101",
      year: 2021,
      month: 10,
      url: "https://dlcdnets.asus.com/x.ZIP",
    });
  });

  it("modèle inconnu : null", () => {
    expect(latestFromAsus({ Result: null, Status: "FAIL" })).toBeNull();
  });

  it("compare les versions en nombres", () => {
    expect(isLatestBios("3101", "3101")).toBe(true);
    expect(isLatestBios("3202", "3101")).toBe(true);
    expect(isLatestBios("2901", "3101")).toBe(false);
    expect(isLatestBios("F12a", "f12A")).toBe(true);
  });

  it("ne cherche que les modèles ASUS au nom propre", () => {
    expect(canLookupBios({ maker: "ASUS", model: "TUF B360-PRO GAMING (WI-FI)" })).toBe(true);
    expect(canLookupBios({ maker: "MSI", model: "MAG B550 TOMAHAWK" })).toBe(false);
    expect(isBiosModel("x<script>")).toBe(false);
  });
});
