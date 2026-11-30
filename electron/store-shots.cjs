// ─────────────────────────────────────────────────────────────────────────────
// Captures d'écran pour le Microsoft Store (1366 × 768), dans une langue :
//   SLOWFI_STORE_SHOTS=docs/store/screens SLOWFI_STORE_LANG=fr npx electron .
// Accueil avec le test de débit terminé, résultats du diagnostic, capteurs,
// mises à jour des pilotes, historique, dépannage.
// Outil de développement : n'est pas inclus dans l'application publiée.
// ─────────────────────────────────────────────────────────────────────────────
const fs = require("node:fs");
const path = require("node:path");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function storeShots(win, dir, lang = "fr") {
  const js = (code) => win.webContents.executeJavaScript(code);
  fs.mkdirSync(dir, { recursive: true });
  win.setContentSize(1366, 768);
  win.center();
  await js(`localStorage.setItem("slowfi-lang", ${JSON.stringify(lang)})`);
  win.webContents.reload();
  await new Promise((r) => win.webContents.once("did-finish-load", r));
  await wait(1500);

  const shot = async (name) => {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, `${lang}-${name}.png`), image.toPNG());
  };
  const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)})?.click()`);

  const byText = (text) => `[...document.querySelectorAll("button")]
    .find((b) => b.textContent.includes(${JSON.stringify(text)}))`;
  const toTop = () => js(`document.getElementById("scroll-root").scrollTop = 0`);

  // Accueil : le test de débit, résultats affichés.
  await js(`${byText(lang === "en" ? "Test the connection" : "Tester la connexion")}?.click()`);
  const done = lang === "en" ? "Look for improvements" : "Rechercher des améliorations";
  for (let i = 0; i < 120; i++) {
    if ((await js("document.body.innerText")).includes(done)) break;
    await wait(500);
  }
  await wait(1200);
  await toTop();
  await wait(400);
  await shot("1-accueil");

  // Diagnostic complet : depuis le bouton de l'accueil, jusqu'au verdict.
  const start = lang === "en" ? "Run the diagnostic" : "Lancer le diagnostic";
  await js(`[...document.querySelectorAll("button")]
    .find((b) => b.textContent.includes(${JSON.stringify(start)}))?.click()`);
  const verdict = lang === "en" ? "Hardware — " : "Matériel — ";
  for (let i = 0; i < 180; i++) {
    if ((await js("document.body.textContent")).includes(verdict)) break;
    await wait(500);
  }
  await wait(1500);
  // Le verdict du matériel en haut de la zone visible.
  await js(`(() => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode()))
      if (node.textContent.startsWith(${JSON.stringify(verdict)})) break;
    const root = document.getElementById("scroll-root");
    if (!node) return;
    const top = node.parentElement.getBoundingClientRect().top;
    root.scrollTop += top - root.getBoundingClientRect().top - 24;
  })()`);
  await wait(600);
  await shot("2-diagnostic");

  // Mises à jour des pilotes (application seulement), une fois les
  // recherches terminées, en haut de la zone visible.
  const drivers = lang === "en" ? "Driver updates" : "Mises à jour des pilotes";
  const busy = lang === "en" ? "Searching…" : "Recherche…";
  for (let i = 0; i < 60; i++) {
    if (!(await js("document.body.textContent")).includes(busy)) break;
    await wait(500);
  }
  await js(`(() => {
    const root = document.getElementById("scroll-root");
    const head = [...root.querySelectorAll("*")].find(
      (e) => e.children.length === 0 && e.textContent === ${JSON.stringify(drivers)},
    );
    if (!head) return;
    const top = head.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop += top - 40;
  })()`);
  await wait(600);
  await shot("6-pilotes");

  // Capteurs, avec les lectures affichées.
  await click('a[href="/capteurs"]');
  await wait(9000);
  await shot("3-capteurs");

  // Historique, la dernière analyse ouverte.
  await click('a[href="/historique"]');
  await wait(800);
  await click("button.run");
  await wait(600);
  await shot("4-historique");

  // Dépannage : le Wi-Fi choisi, ses vérifications affichées.
  await click('a[href="/depannage"]');
  await wait(800);
  await js(`${byText("Wi-Fi")}?.click()`);
  await wait(1800);
  // Les pastilles en haut de la zone visible, le résultat dessous.
  await js(`(() => {
    const root = document.getElementById("scroll-root");
    const first = document.querySelector("button[aria-pressed]");
    if (!first) return;
    const top = first.getBoundingClientRect().top - root.getBoundingClientRect().top;
    root.scrollTop += top - 64;
  })()`);
  await wait(500);
  await shot("5-depannage");
};
