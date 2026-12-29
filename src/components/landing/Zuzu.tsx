export type ZuzuMood = "ouvindo" | "apresentando";

const WING_DOWN = "M150 356C92 392 78 470 104 532C112 548 130 546 136 530C140 550 162 550 168 532C174 546 192 542 196 526C208 470 200 396 150 356Z";
const WING_OPEN = "M176 420C112 424 52 396 14 350C2 334 16 316 34 324C24 304 46 288 62 302C58 280 84 272 98 288C128 316 162 330 202 332Z";
const MIRROR = "translate(640 0) scale(-1 1)";

/**
 * Zuzu, a arara-azul do SlideAI. Dois estados: "ouvindo" (asas recolhidas,
 * olhando para baixo) e "apresentando" (asas abertas, bico aberto). A troca é
 * toda em CSS (landing.css) e o penacho reage um instante antes do rosto. Com
 * `attentive`, ela olha para baixo, para o que a pessoa escreve.
 */
export const Zuzu = ({ mood, attentive, className }: { mood: ZuzuMood; attentive?: boolean; className?: string }) => (
  <svg
    viewBox="0 -44 640 724"
    role="img"
    aria-label="Zuzu, a arara-azul do SlideAI, de gravata-borboleta violeta"
    data-mood={mood}
    data-attentive={attentive || undefined}
    className={`zuzu ${className ?? ""}`}
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <g className="zuzu-body">
      <path d="M372 540C456 574 536 542 574 446C584 420 622 428 622 460C620 574 560 632 474 636C410 638 360 618 340 584Z" fill="#1B4BD8" />
      <path d="M404 584C484 606 566 556 596 462" stroke="#7FB0FF" strokeWidth="13" />
      <path d="M228 640a21 21 0 0 1 4-40h50a21 21 0 0 1 4 40ZM354 640a21 21 0 0 1 4-40h50a21 21 0 0 1 4 40Z" fill="#5B5486" />
      <g className="zuzu-wing-open"><path d={WING_OPEN} fill="#1B4BD8" /></g>
      <g transform={MIRROR}><g className="zuzu-wing-open"><path d={WING_OPEN} fill="#1B4BD8" /></g></g>
      <g className="zuzu-crest">
        <path d="M308 146C262 134 234 104 232 66C272 68 308 96 322 138Z" fill="#1B4BD8" />
        <path d="M336 146C348 108 376 82 414 78C414 114 388 142 350 152Z" fill="#1B4BD8" />
        <path d="M306 142C284 100 294 50 328 22C358 54 362 104 338 144Z" fill="#5C97FF" />
      </g>
      <path d="M320 112C436 112 504 194 504 304C504 366 520 416 512 480C502 570 424 616 320 616C216 616 138 570 128 480C120 416 136 366 136 304C136 194 204 112 320 112Z" fill="#2E6BFF" />
      <path d="M320 436C392 436 440 474 440 528C440 584 388 616 320 616C252 616 200 584 200 528C200 474 248 436 320 436Z" fill="#A9CBFF" />
      <path d="M254 536q14 14 28 0M306 536q14 14 28 0M358 536q14 14 28 0M280 570q14 14 28 0M332 570q14 14 28 0" stroke="#7FB0FF" strokeWidth="7" />
      <path d="M158 358a26 18 0 1 0 52 0a26 18 0 1 0-52 0ZM430 358a26 18 0 1 0 52 0a26 18 0 1 0-52 0Z" fill="#FF9DB4" />
      <circle cx="238" cy="274" r="66" fill="#FFD23F" /><circle cx="402" cy="274" r="66" fill="#FFD23F" />
      <g className="zuzu-eyes">
        <circle cx="238" cy="274" r="53" fill="#fff" /><circle cx="402" cy="274" r="53" fill="#fff" />
        <g className="zuzu-pupils">
          <circle cx="238" cy="274" r="35" fill="#221E3A" /><circle cx="402" cy="274" r="35" fill="#221E3A" />
          <path d="M238 260a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM402 260a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM220 290a6 6 0 1 0 12 0a6 6 0 1 0-12 0ZM384 290a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z" fill="#fff" />
        </g>
      </g>
      <path className="zuzu-smile" d="M206 286Q238 240 270 286M370 286Q402 240 434 286" stroke="#221E3A" strokeWidth="13" />
      <path d="M250 338C254 444 386 444 390 338Z" fill="#FFD23F" />
      <g className="zuzu-mouth">
        <path d="M250 338C254 470 386 470 390 338Z" fill="#FFD23F" />
        <path d="M270 366C274 432 366 432 370 366Z" fill="#221E3A" />
        <path d="M290 398C300 384 340 384 350 398C342 412 298 412 290 398Z" fill="#FF7E9D" />
      </g>
      <path d="M320 292C362 292 388 316 384 346C381 372 348 380 331 401Q320 412 309 401C292 380 259 372 256 346C252 316 278 292 320 292Z" fill="#3A3459" />
      <path d="M286 322Q300 308 322 308" stroke="#7D76A6" strokeWidth="9" />
      <path d="M320 474C300 450 270 446 262 452C254 462 254 488 262 497C270 503 300 498 320 474C340 450 370 446 378 452C386 462 386 488 378 497C370 503 340 498 320 474Z" fill="#6C47FF" />
      <rect x="306" y="459" width="28" height="30" rx="11" fill="#4B28D9" />
      <g transform="translate(-4 24)"><g className="zuzu-wing-down"><path d={WING_DOWN} fill="#1B4BD8" /><path d="M124 452q16 13 32 0M130 492q16 13 32 0" stroke="#5C97FF" strokeWidth="9" /></g></g>
      <g transform="translate(644 24) scale(-1 1)"><g className="zuzu-wing-down"><path d={WING_DOWN} fill="#1B4BD8" /><path d="M124 452q16 13 32 0M130 492q16 13 32 0" stroke="#5C97FF" strokeWidth="9" /></g></g>
    </g>
  </svg>
);
