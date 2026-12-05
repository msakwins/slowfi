// ─────────────────────────────────────────────────────────────────────────────
// Le PC au trait : boîtier, carte mère, processeur, mémoire, carte graphique,
// SSD, alimentation. Les pièces à changer s'allument à la couleur du
// matériel et se tracent ; les autres restent grises.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useRef } from "react";
import styled, { keyframes } from "styled-components";

const draw = keyframes`
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
`;

// En boucle : la pièce se trace, reste, s'efface, et recommence.
const drawLoop = keyframes`
  0% { stroke-dashoffset: 1; opacity: 1; }
  40% { stroke-dashoffset: 0; opacity: 1; }
  85% { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; }
`;

const Svg = styled.svg`
  width: 100%;
  max-width: 220px;
  height: auto;
  flex: none;

  * {
    fill: none;
    stroke: #334155;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .case {
    stroke: #1e293b;
  }
  .board {
    stroke-dasharray: 4 4;
  }
  /* Pièce à changer : tracée à la couleur du matériel. Seuls les traits
     s'animent : le groupe qui les porte transmettrait son tracé. */
  .on :not(g) {
    stroke: #fb923c;
    stroke-width: 1.5;
    stroke-dasharray: 1;
    animation: ${draw} 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .on.board-part * {
    stroke-dasharray: 1;
  }
  /* Fond de la pièce : le bleu du fond de page, en plus clair. */
  .on .fill {
    fill: rgb(143 179 196 / 0.07);
    transition: fill 0.25s ease;
  }
  /* Survol : la pièce se retrace en boucle tant que le pointeur reste. */
  .on.hot :not(g) {
    stroke: #fdba74;
    stroke-width: 2;
    animation: ${drawLoop} 2.6s ease-in-out infinite;
  }
  &[data-loop] .on :not(g) {
    animation: ${drawLoop} 3.2s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .on * {
      animation: none;
      stroke-dasharray: none;
    }
  }
`;

/** Une pièce : allumée si elle fait partie des changements. */
function Part({ on, hot, delay = 0, className = "", children }) {
  // Chaque survol recrée le groupe : le tracé repart de zéro. La sortie du
  // survol ne le recrée pas, rien ne se retrace.
  const runs = useRef(0);
  const was = useRef(false);
  if (on && hot && !was.current) runs.current += 1;
  was.current = Boolean(on && hot);
  const first = runs.current === 0;
  // Déjà survolée puis quittée : la pièce reste tracée, sans rejouer.
  const still = on && !hot && !first;
  return (
    <g className={`${on ? "on" : ""} ${on && hot ? "hot" : ""} ${className}`}>
      <g key={runs.current}>
        {React.Children.map(children, (c) =>
          React.cloneElement(c, {
            pathLength: 1,
            style: still
              ? { animation: "none" }
              : on && first
                ? { animationDelay: `${delay}s` }
                : undefined,
          }),
        )}
      </g>
    </g>
  );
}

/**
 * @param {{ changed: string[], hot?: string|null }} props  emplacements
 *   changés : gpu, board, cpu, cooler, memory, ssd, psu ; hot : la pièce
 *   survolée dans la liste
 */
export default function PcDrawing({ changed, hot = null, loop = false }) {
  const on = (slot) => changed.includes(slot);
  // Les pièces se tracent l'une après l'autre.
  const order = ["board", "cpu", "cooler", "memory", "gpu", "ssd", "psu"];
  const delay = (slot) =>
    Math.max(0, order.filter((s) => on(s)).indexOf(slot)) * 0.12;
  return (
    <Svg viewBox="0 0 220 300" aria-hidden="true" data-loop={loop || undefined}>
      <rect className="case" x="6" y="6" width="208" height="288" rx="10" />
      {/* Baie à disques, en bas à droite. */}
      <rect x="150" y="226" width="48" height="54" rx="3" />
      <Part on={on("board")} hot={hot === "board"} delay={delay("board")} className="board board-part">
        <rect className="fill" x="22" y="22" width="156" height="186" rx="6" />
      </Part>
      <Part on={on("cpu")} hot={hot === "cpu"} delay={delay("cpu")}>
        <rect className="fill" x="68" y="44" width="42" height="42" rx="3" />
      </Part>
      <Part on={on("cooler")} hot={hot === "cooler"} delay={delay("cooler")}>
        <circle cx="89" cy="65" r="14" />
      </Part>
      <Part on={on("memory")} hot={hot === "memory"} delay={delay("memory")}>
        <rect className="fill" x="124" y="36" width="8" height="60" rx="2" />
        <rect className="fill" x="137" y="36" width="8" height="60" rx="2" />
      </Part>
      <Part on={on("ssd")} hot={hot === "ssd"} delay={delay("ssd")}>
        <rect className="fill" x="36" y="104" width="46" height="9" rx="2" />
      </Part>
      <Part on={on("gpu")} hot={hot === "gpu"} delay={delay("gpu")}>
        <rect className="fill" x="28" y="128" width="166" height="34" rx="5" />
        <circle cx="76" cy="145" r="11" />
        <circle cx="132" cy="145" r="11" />
      </Part>
      <Part on={on("psu")} hot={hot === "psu"} delay={delay("psu")}>
        <rect className="fill" x="22" y="228" width="112" height="52" rx="4" />
        <path d="M34 244h88M34 256h88" />
      </Part>
    </Svg>
  );
}
