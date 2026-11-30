// ─────────────────────────────────────────────────────────────────────────────
// Pendant le diagnostic complet (application) : une courte information, puis
// la suivante, jusqu'aux résultats ; l'ordre change à chaque analyse.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { useLang } from "./i18n.jsx";

const TEXT = {
  fr: {
    head: "Le saviez-vous ?",
    facts: [
      "Un disque presque plein peut ralentir tout le PC.",
      "Le Wi-Fi 5 GHz est plus rapide, mais traverse moins bien les murs que le 2,4 GHz.",
      "Un câble Ethernet donne un débit plus stable que le Wi-Fi.",
      "Un PC qui chauffe ralentit pour se protéger.",
      "Une box posée au sol ou dans un meuble perd une partie de sa portée.",
      "Un SSD démarre Windows plusieurs fois plus vite qu'un disque dur.",
      "Les applications lancées au démarrage ralentissent l'allumage du PC.",
      "La poussière dans les ventilateurs fait monter la température.",
      "Le Bluetooth et le Wi-Fi 2,4 GHz utilisent les mêmes fréquences.",
      "Un disque externe branché en USB 2 tourne bien en dessous de sa vitesse.",
    ],
  },
  en: {
    head: "Did you know?",
    facts: [
      "A nearly full drive can slow the whole PC down.",
      "5 GHz Wi-Fi is faster, but goes through walls less well than 2.4 GHz.",
      "An Ethernet cable gives a steadier speed than Wi-Fi.",
      "A PC that runs hot slows down to protect itself.",
      "A router on the floor or inside a cabinet loses some of its range.",
      "An SSD starts Windows several times faster than a hard drive.",
      "Apps that launch at startup slow down boot time.",
      "Dust in the fans pushes temperatures up.",
      "Bluetooth and 2.4 GHz Wi-Fi use the same frequencies.",
      "An external drive on USB 2 runs well below its speed.",
    ],
  },
};

const FACT_MS = 4500;

const Box = styled.div`
  margin-top: 36px;

  .head {
    margin: 0 0 6px;
    font-size: 12px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    font-weight: 500;
    color: #8fb3c4;
  }
  /* L'ancienne et la nouvelle information au même endroit ; la hauteur
     tient deux lignes de texte, la page ne bouge pas. */
  .stage {
    display: grid;
    align-items: start;
    min-height: 42px;
  }
  .stage > * {
    grid-area: 1 / 1;
  }
  p.fact {
    margin: 0;
    max-width: 52ch;
    font-size: 14px;
    line-height: 1.5;
    color: #cdeef6;
  }
  p.in {
    -webkit-mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
    mask-image: linear-gradient(90deg, #000 40%, transparent 60%);
    -webkit-mask-size: 250% 100%;
    mask-size: 250% 100%;
    animation: fact-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  p.out {
    animation: fact-out 0.45s ease forwards;
  }
  @keyframes fact-in {
    from {
      opacity: 0;
      transform: translateX(-12px);
      -webkit-mask-position: 100% 0;
      mask-position: 100% 0;
    }
    40% {
      opacity: 1;
    }
    to {
      opacity: 1;
      transform: none;
      -webkit-mask-position: 0 0;
      mask-position: 0 0;
    }
  }
  @keyframes fact-out {
    to {
      opacity: 0;
      filter: blur(2px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    p.in {
      animation: none;
      -webkit-mask-image: none;
      mask-image: none;
    }
    p.out {
      display: none;
    }
  }
`;

// Ordre mélangé, tiré une fois par analyse.
const shuffle = (n) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default function Facts() {
  const { lang } = useLang();
  const t = TEXT[lang];
  const [order] = useState(() => shuffle(TEXT.fr.facts.length));
  // Numéro de l'information affichée.
  const [n, setN] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setN((x) => x + 1), FACT_MS);
    return () => clearInterval(id);
  }, []);

  const fact = (n) => t.facts[order[n % order.length]];

  return (
    <Box>
      <p className="head">{t.head}</p>
      <div className="stage" aria-live="polite">
        {n > 0 && (
          <p key={`o${n}`} className="fact out" aria-hidden="true">
            {fact(n - 1)}
          </p>
        )}
        <p key={`i${n}`} className="fact in">
          {fact(n)}
        </p>
      </div>
    </Box>
  );
}
