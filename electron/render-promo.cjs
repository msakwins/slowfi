// ─────────────────────────────────────────────────────────────────────────────
// Vidéo de présentation animée (1920 × 1080, 30 images par seconde), rendue
// image par image : trois problèmes qui glissent, logo qui se dessine,
// l'application filmée pendant l'analyse (record-clip.cjs), écrans
// de l'application (docs/store/screens) qui entrent et zooment, avec une
// scène plus longue pour les mises à jour des pilotes (application
// seulement), carte de fin.
//   PROMO_LANG=fr PROMO_OUT=dossier npx electron electron/render-promo.cjs
// scripts/promo.mjs enchaîne le rendu et l'encodage en MP4.
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const W = 1920;
const H = 1080;
const FPS = 30;
const lang = process.env.PROMO_LANG === "en" ? "en" : "fr";
const OUT = process.env.PROMO_OUT || path.join(os.tmpdir(), `slowfi-promo-${lang}`);
const SCREENS = path.join(__dirname, "..", "docs", "store", "screens");
const CLIP = process.env.PROMO_CLIP || path.join(os.tmpdir(), `slowfi-clip-${lang}`);

const TEXT = {
  fr: {
    q: ["Wi-Fi instable", "PC qui rame", "Pilotes pas à jour"],
    run: "Analyse en cours",
    tagline: "Diagnostic de connexion et de matériel",
    s1: "Débit, latence et stabilité de la ligne",
    s2: "Problèmes détectés et corrections",
    drivers: "Mises à jour des pilotes",
    driversSub: "Version installée comparée à la dernière disponible",
    s3: "Températures, usure des SSD, ventilateurs",
    s4: "Un dépannage par problème",
    s5: "Avant et après chaque changement",
    where: "Microsoft Store · slowfi.app",
  },
  en: {
    q: ["Unstable Wi-Fi", "Sluggish PC", "Drivers out of date"],
    run: "Analysis in progress",
    tagline: "Connection and hardware diagnostics",
    s1: "Speed, latency and line stability",
    s2: "Issues found, and how to fix them",
    drivers: "Driver updates",
    driversSub: "Installed version compared with the latest available",
    s3: "Temperatures, SSD wear, fans",
    s4: "Troubleshooting, one issue at a time",
    s5: "Before and after every change",
    where: "Microsoft Store · slowfi.app",
  },
}[lang];

const img = (name) =>
  "data:image/png;base64," +
  fs.readFileSync(path.join(SCREENS, `${lang}-${name}.png`)).toString("base64");

// Scènes : [début, fin] en secondes. Les pilotes ont la plus longue.
const SCENES = {
  q: [0, 4.4],
  logo: [4.4, 8],
  run: [8, 18],
  s1: [18, 22.5],
  s2: [22.5, 27],
  dr: [27, 33.5],
  s3: [33.5, 38],
  s4: [38, 42.5],
  s5: [42.5, 47],
  end: [47, 51],
};
const DURATION = 51;

// Séquence filmée : le test de débit sur les 3,6 premières secondes de la
// scène, le diagnostic sur le reste.
const clipMeta = JSON.parse(fs.readFileSync(path.join(CLIP, "meta.json"), "utf8"));
const CLIP_DATA = {
  times: clipMeta.times,
  speedEnd: clipMeta.speedEnd,
  end: clipMeta.end,
  split: 3.6,
  dir: "file:///" + CLIP.replace(/\\/g, "/"),
};

// Écrans de chaque scène, dans l'ordre.
const SHOTS = {
  s1: "1-accueil",
  s2: "2-diagnostic",
  dr: "6-pilotes",
  s3: "3-capteurs",
  s4: "5-depannage",
  s5: "4-historique",
};

// Polices de l'application : Inter pour le texte, Nunito pour le nom.
const font = (pkg, file) =>
  "data:font/woff2;base64," +
  fs
    .readFileSync(
      path.join(__dirname, "..", "node_modules", "@fontsource-variable", pkg, "files", file),
    )
    .toString("base64");
const FONTS = `@font-face { font-family: "Inter"; font-weight: 100 900; src: url(${font("inter", "inter-latin-wght-normal.woff2")}) format("woff2"); }
  @font-face { font-family: "Nunito"; font-weight: 200 1000; src: url(${font("nunito", "nunito-latin-wght-normal.woff2")}) format("woff2"); }`;

const LOGO = (id) => `<div class="word">slo<svg viewBox="0 0 38 24" fill="none" stroke="#22d3ee" stroke-linecap="round" stroke-linejoin="round">
      <path id="${id}" pathLength="1" d="M1.5 14H5l3.8 7 4.6-15 4.6 15 3.6-10 2.6 3H36" stroke-width="2.7" stroke-dasharray="1"/></svg>fi</div>`;

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
  ${FONTS}
  * { margin: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #020617; }
  body { font-family: "Inter", system-ui, sans-serif; color: #e0fbff; position: relative; }
  .layer { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 0; }
  .glow { position: absolute; width: 1400px; height: 900px; left: 260px; top: 90px; border-radius: 50%;
          background: radial-gradient(closest-side, rgba(34,211,238,.14), rgba(167,139,250,.06), transparent); }
  .q { font-size: 112px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.2; text-align: center; }
  .q span { display: block; }
  .word { display: flex; align-items: center; font-family: "Nunito", sans-serif; font-size: 170px; font-weight: 800; letter-spacing: 0.09em; line-height: 1; }
  .word svg { width: 1.5em; height: 0.9em; margin: 0 0.05em; overflow: visible;
              filter: drop-shadow(0 0 16px rgba(34,211,238,.7)) drop-shadow(0 0 40px rgba(34,211,238,.6)); }
  .tag { margin-top: 44px; font-size: 44px; color: #8fb3c4; }
  .bar { margin-top: 40px; width: 560px; height: 8px; border-radius: 8px; background: #111a2e; overflow: hidden; }
  .bar div { height: 100%; background: linear-gradient(90deg, #22d3ee, #f97316, #a78bfa); }
  .stage { position: absolute; inset: 0; perspective: 1800px; }
  .shot { position: absolute; left: 50%; top: 58%; width: 1366px; height: 768px; margin: -384px 0 0 -683px;
          border-radius: 14px; overflow: hidden; border: 1px solid #1e293b;
          box-shadow: 0 40px 120px rgba(0,0,0,.6), 0 0 80px rgba(34,211,238,.08); }
  .shot img { display: block; width: 1366px; height: 768px; transform-origin: 50% 50%; }
  .cap { position: absolute; left: 0; right: 0; top: 64px; display: flex; justify-content: center; align-items: center; gap: 24px;
         font-size: 58px; font-weight: 700; letter-spacing: -0.01em; }
  .cap i { font-style: normal; background: linear-gradient(90deg, #22d3ee, #f97316, #a78bfa); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .sub { position: absolute; left: 0; right: 0; top: 148px; text-align: center; font-size: 32px; color: #8fb3c4; }
  .end2 { margin-top: 48px; font-size: 40px; color: #b6dbe6; }
</style></head><body>
  <div class="glow" id="glow"></div>

  <div class="layer" id="q"><div class="q">
    ${TEXT.q.map((x, i) => `<span id="q${i}" style="color:${["#22d3ee", "#f97316", "#a78bfa"][i]}">${x}</span>`).join("")}
  </div></div>

  <div class="layer" id="run">
    <div class="cap"><i id="runc">${TEXT.run}</i></div>
    <div class="stage"><div class="shot" id="runw"><img id="runi"></div></div>
  </div>

  <div class="layer" id="logo">
    ${LOGO("p1")}
    <div class="tag" id="tag">${TEXT.tagline}</div>
    <div class="bar"><div id="fill"></div></div>
  </div>

  ${Object.keys(SHOTS)
    .map(
      (s) => `<div class="layer" id="${s}">
    <div class="cap"><i id="${s}c">${s === "dr" ? TEXT.drivers : TEXT[s]}</i></div>
    ${s === "dr" ? `<div class="sub" id="drs">${TEXT.driversSub}</div>` : ""}
    <div class="stage"><div class="shot" id="${s}w"><img id="${s}i" src="${img(SHOTS[s])}"></div></div>
  </div>`,
    )
    .join("\n")}

  <div class="layer" id="end">
    ${LOGO("p2")}
    <div class="end2" id="e2">${TEXT.where}</div>
  </div>
<script>
  const S = ${JSON.stringify(SCENES)};
  const C = ${JSON.stringify(CLIP_DATA)};
  // Image de la séquence filmée à l'instant u de la scène (en secondes).
  const clipFrame = (u) => {
    const len = S.run[1] - S.run[0];
    const real = u < C.split
      ? (Math.max(0, u) / C.split) * C.speedEnd
      : C.speedEnd + ((u - C.split) / (len - C.split)) * (C.end - C.speedEnd);
    let lo = 0, hi = C.times.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C.times[m] <= real) lo = m; else hi = m - 1; }
    return C.dir + "/frame-" + String(lo + 1).padStart(5, "0") + ".png";
  };
  const $ = (id) => document.getElementById(id);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => { x = clamp(x); return x < 0.5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3) / 2; };
  const out = (x) => 1 - Math.pow(1 - clamp(x), 3);
  // Opacité d'une scène : fondu de 0,45 s à l'entrée et à la sortie.
  const vis = (t, [a, b]) => clamp((t - a) / 0.45) * clamp((b - t) / 0.45);
  // Texte qui glisse depuis un côté (dir : -1 gauche, 1 droite) en se
  // dévoilant.
  const slide = (el, k, dir, dist) => {
    el.style.opacity = k;
    el.style.transform = "translateX(" + (dir * dist * (1 - k)) + "px)";
    el.style.clipPath = dir < 0
      ? "inset(-20% " + (100 * (1 - k)) + "% -20% 0)"
      : "inset(-20% 0 -20% " + (100 * (1 - k)) + "%)";
  };
  window.setFrame = async (t) => {
    $("glow").style.transform = "translate(" + (Math.sin(t / 3) * 120) + "px," + (Math.cos(t / 4) * 60) + "px)";

    // Trois problèmes : chacun glisse d'un côté, l'un après l'autre.
    $("q").style.opacity = vis(t, S.q);
    for (let i = 0; i < 3; i++)
      slide($("q" + i), out((t - 0.25 - i * 0.6) / 0.7), i % 2 ? 1 : -1, 220);

    // Logo : le w se dessine, la barre se remplit, la phrase glisse.
    $("logo").style.opacity = vis(t, S.logo);
    const l = t - S.logo[0];
    $("p1").style.strokeDashoffset = 1 - ease(l / 1.4);
    $("fill").style.width = (100 * ease((l - 0.3) / 2.6)) + "%";
    slide($("tag"), out((l - 1.1) / 0.8), -1, 160);

    // Écrans : arrivée inclinée par le bas, puis lent zoom ou défilement.
    const moves = {
      s1: (k) => "scale(" + (1 + 0.06 * k) + ")",
      s2: (k) => "translateY(" + (-120 * k) + "px) scale(1.12)",
      dr: (k) => "scale(" + (1 + 0.32 * k) + ")",
      s3: (k) => "scale(" + (1 + 0.08 * k) + ")",
      s4: (k) => "scale(" + (1 + 0.07 * k) + ")",
      s5: (k) => "scale(" + (1.04 + 0.05 * k) + ")",
    };
    Object.keys(moves).forEach((s, i) => {
      const [a0, b0] = S[s];
      $(s).style.opacity = vis(t, S[s]);
      const k = clamp((t - a0) / (b0 - a0));
      const enter = out((t - a0) / 0.9);
      $(s + "w").style.transform =
        "translateY(" + (110 * (1 - enter)) + "px) rotateX(" + (14 * (1 - enter)) + "deg)";
      // Pilotes : le zoom part vers la carte graphique, en bas à droite.
      if (s === "dr") $(s + "i").style.transformOrigin = "78% 92%";
      $(s + "i").style.transform = moves[s](ease(s === "dr" ? (t - a0 - 1.2) / 4.2 : k));
      // Légendes : depuis la gauche ou la droite, en alternance.
      slide($(s + "c"), out((t - a0 - 0.15) / 0.75), i % 2 ? 1 : -1, 180);
    });
    // Pilotes : la phrase glisse depuis la gauche.
    const d = t - S.dr[0];
    slide($("drs"), out((d - 0.9) / 0.7), -1, 200);

    // Analyse en cours : l'application filmée, arrivée inclinée, sans zoom.
    $("run").style.opacity = vis(t, S.run);
    const r = t - S.run[0];
    const re = out(r / 0.9);
    $("runw").style.transform =
      "translateY(" + (110 * (1 - re)) + "px) rotateX(" + (14 * (1 - re)) + "deg)";
    slide($("runc"), out((r - 0.15) / 0.75), 1, 180);
    if (t > S.run[0] - 0.5 && t < S.run[1] + 0.5) {
      const src = clipFrame(Math.min(r, S.run[1] - S.run[0]));
      const im = $("runi");
      if (im.dataset.src !== src) {
        im.dataset.src = src;
        im.src = src;
        await im.decode().catch(() => {});
      }
    }

    // Fin : logo, puis l'adresse.
    $("end").style.opacity = clamp((t - S.end[0]) / 0.45);
    const e = t - S.end[0];
    $("p2").style.strokeDashoffset = 1 - ease(e / 1.2);
    slide($("e2"), out((e - 0.8) / 0.7), -1, 160);
  };
  setFrame(0);
</script></body></html>`;

app.on("window-all-closed", () => {});

app.whenReady().then(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    width: W,
    height: H,
    show: false,
    frame: false,
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { offscreen: true, zoomFactor: 1 },
  });
  const tmp = path.join(os.tmpdir(), `slowfi-promo-${lang}.html`);
  fs.writeFileSync(tmp, page);
  await win.loadFile(tmp);
  await win.webContents.executeJavaScript("document.fonts.ready.then(() => 1)");
  await new Promise((r) => setTimeout(r, 800));
  const total = Math.round(DURATION * FPS);
  for (let i = 0; i < total; i++) {
    await win.webContents.executeJavaScript(`setFrame(${i / FPS})`);
    await new Promise((r) => setTimeout(r, 25));
    const image = await win.webContents.capturePage();
    const size = image.getSize();
    const frame =
      size.width === W && size.height === H ? image : image.resize({ width: W, height: H });
    fs.writeFileSync(
      path.join(OUT, `frame-${String(i + 1).padStart(5, "0")}.png`),
      frame.toPNG(),
    );
  }
  fs.rmSync(tmp, { force: true });
  console.log(`ok ${total} images`);
  app.quit();
});
