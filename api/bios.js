// ─────────────────────────────────────────────────────────────────────────────
// GET /api/bios?maker=ASUS&model=TUF%20B360-PRO%20GAMING%20(WI-FI)
//
// Dernier BIOS publié pour une carte mère, lu sur la page support du
// constructeur (ASUS seulement). Le navigateur ne peut pas l'interroger
// lui-même (pas d'en-têtes CORS) : cette fonction s'en charge.
//
// Rien n'est enregistré. La réponse dépend seulement du modèle : le CDN de
// Vercel la garde un jour.
// ─────────────────────────────────────────────────────────────────────────────
import { isBiosModel, lookupBios } from "../src/lib/biosLookup.js";

const DAY = 60 * 60 * 24;

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "method" });
    return;
  }
  const maker = String(req.query.maker ?? "");
  const model = String(req.query.model ?? "");
  if (maker !== "ASUS" || !isBiosModel(model)) {
    res.status(400).json({ error: "model" });
    return;
  }
  try {
    const latest = await lookupBios(maker, model);
    res.setHeader(
      "Cache-Control",
      `public, s-maxage=${DAY}, stale-while-revalidate=${DAY}`,
    );
    res.status(200).json({ latest });
  } catch {
    res.setHeader("Cache-Control", "public, s-maxage=300");
    res.status(502).json({ error: "vendor" });
  }
}
