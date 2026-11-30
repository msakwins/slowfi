// ─────────────────────────────────────────────────────────────────────────────
// Séquence « analyse en cours » de la vidéo de présentation, dans une langue :
//   SLOWFI_CLIP=dossier SLOWFI_CLIP_LANG=fr npx electron .
// Fenêtre de 1366 × 768 : le test de débit jusqu'à son résultat, puis le
// diagnostic complet jusqu'au verdict. Les images (frame-00001.png…) et leurs
// instants (meta.json) vont dans le dossier ; electron/render-promo.cjs les
// rejoue en accéléré.
// Outil de développement : n'est pas inclus dans l'application publiée.
// ─────────────────────────────────────────────────────────────────────────────
const fs = require("node:fs");
const path = require("node:path");

const STEP = 33; // ms visés entre deux images
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function recordClip(win, dir, lang = "fr") {
  const js = (code) => win.webContents.executeJavaScript(code);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  win.setContentSize(1366, 768);
  win.center();
  await js(`localStorage.setItem("slowfi-lang", ${JSON.stringify(lang)})`);
  win.webContents.reload();
  await new Promise((r) => win.webContents.once("did-finish-load", r));
  await wait(1500);

  const times = [];
  const t0 = Date.now();
  let stop = false;
  const loop = (async () => {
    while (!stop) {
      const started = Date.now();
      const image = await win.webContents.capturePage();
      times.push(started - t0);
      fs.writeFileSync(
        path.join(dir, `frame-${String(times.length).padStart(5, "0")}.png`),
        image.toPNG(),
      );
      await wait(Math.max(0, STEP - (Date.now() - started)));
    }
  })();
  const clickText = (text) =>
    js(`[...document.querySelectorAll("button")]
      .find((b) => b.textContent.includes(${JSON.stringify(text)}))?.click()`);
  const until = async (text, max = 120000) => {
    for (let t = 0; t < max; t += 250) {
      if ((await js("document.body.textContent")).includes(text)) return;
      await wait(250);
    }
  };

  // 1. Test de débit, jusqu'au résultat.
  await wait(800);
  await clickText(lang === "en" ? "Test the connection" : "Tester la connexion");
  await until(lang === "en" ? "Look for improvements" : "Rechercher des améliorations");
  await wait(1200);
  const speedEnd = Date.now() - t0;

  // 2. Le bouton du diagnostic à l'écran, puis le diagnostic jusqu'au verdict.
  await js(`(async () => {
    const root = document.getElementById("scroll-root");
    const btn = [...document.querySelectorAll("button")].find((b) =>
      b.textContent.includes(${JSON.stringify(lang === "en" ? "Run the diagnostic" : "Lancer le diagnostic")}));
    if (!btn) return;
    const target = root.scrollTop + btn.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom + 120;
    const from = root.scrollTop, steps = 50;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      root.scrollTop = from + (target - from) * e;
      await new Promise((r) => setTimeout(r, 16));
    }
  })()`);
  await wait(500);
  await clickText(lang === "en" ? "Run the diagnostic" : "Lancer le diagnostic");
  await until(lang === "en" ? "Hardware — " : "Matériel — ");
  await wait(1500);
  const end = Date.now() - t0;

  stop = true;
  await loop;
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({ times, speedEnd, end }));
  console.log(`ok ${times.length} images, ${(end / 1000).toFixed(1)} s`);
};
