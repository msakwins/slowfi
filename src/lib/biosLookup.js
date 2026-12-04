// ─────────────────────────────────────────────────────────────────────────────
// Dernier BIOS publié pour une carte mère, commun au site (fonction Vercel),
// à l'application desktop et au serveur de développement.
//
// Seul ASUS répond : sa page support lit la liste des BIOS d'un modèle sur
// une adresse publique. MSI et Gigabyte refusent les requêtes automatiques ;
// pour eux, la vérification reste à faire à la main.
// ─────────────────────────────────────────────────────────────────────────────

/** Nom de modèle acceptable : lettres, chiffres, espaces, - _ ( ) / . + */
export function isBiosModel(model) {
  return (
    typeof model === "string" &&
    model.length >= 2 &&
    model.length <= 80 &&
    /^[\w\s\-()/.+]+$/.test(model)
  );
}

/** Constructeurs dont le dernier BIOS peut être lu. */
export function canLookupBios(machine) {
  return machine?.maker === "ASUS" && isBiosModel(machine.model);
}

const ASUS_API =
  "https://www.asus.com/support/api/product.asmx/GetPDBIOS?website=global&cpu=&model=";

/**
 * @param {string} model nom exact du modèle (« TUF B360-PRO GAMING (WI-FI) »)
 * @returns {Promise<{ version: string, year: number, month: number, url: string|null }|null>}
 *   null si le modèle est inconnu ; rejette si le site ne répond pas
 */
export async function asusLatestBios(model) {
  const res = await fetch(ASUS_API + encodeURIComponent(model), {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`asus ${res.status}`);
  const data = await res.json();
  return latestFromAsus(data);
}

/** Réponse ASUS → la version la plus récente de la rubrique « BIOS ». */
export function latestFromAsus(data) {
  const groups = data?.Result?.Obj;
  if (!Array.isArray(groups)) return null;
  const files = groups
    .filter((g) => /^bios$/i.test(g?.Name ?? ""))
    .flatMap((g) => g.Files ?? [])
    .filter((f) => f?.Version && f.IsRelease !== "0");
  const dated = files
    .map((f) => {
      const m = String(f.ReleaseDate ?? "").match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/);
      return m
        ? {
            version: String(f.Version).trim(),
            year: Number(m[1]),
            month: Number(m[2]),
            day: Number(m[3]),
            url: f.DownloadUrl?.Global ?? null,
          }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.year - a.year || b.month - a.month || b.day - a.day);
  if (dated.length === 0) return null;
  const { day: _day, ...latest } = dated[0];
  return latest;
}

/**
 * @param {string} maker
 * @param {string} model
 */
export async function lookupBios(maker, model) {
  if (maker !== "ASUS" || !isBiosModel(model)) return null;
  return asusLatestBios(model);
}

/**
 * La version installée est-elle la dernière (ou plus récente, une bêta) ?
 * Versions numériques (ASUS : « 3101 ») comparées en nombres.
 */
export function isLatestBios(installed, latest) {
  const a = String(installed ?? "").trim();
  const b = String(latest ?? "").trim();
  if (!a || !b) return false;
  if (/^\d+$/.test(a) && /^\d+$/.test(b)) return Number(a) >= Number(b);
  return a.toLowerCase() === b.toLowerCase();
}
