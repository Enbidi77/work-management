// Layered alpine silhouettes for the dashboard banner.
function Pines({ y, color, offset }: { y: number; color: string; offset: number }) {
  return (
    <g fill={color}>
      {Array.from({ length: 142 }, (_, i) => {
        const x = offset + i * 2.6,
          h = (7 + Math.pow(Math.sin(i * 91.23), 6) * 29) * (0.26 + i / 110),
          base = y - i * 0.31 + Math.sin(i / 12) * 5
        return (
          <path
            key={i}
            d="M0 0L-1 -6 -8 -5 -4 -11 -7 -10 -3 -18 -6 -16 -2 -24 -4 -22 0 -40 4 -22 2 -24 6 -16 3 -18 7 -10 4 -11 8 -5 1 -6 1 0Z"
            transform={`translate(${x} ${base}) scale(${h / 40})`}
          />
        )
      })}
    </g>
  )
}
export function Landscape() {
  return (
    <svg aria-hidden="true" className="scenery" viewBox="0 0 850 180" preserveAspectRatio="none">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#b3bafa" />
          <stop offset=".53" stopColor="#ffe1dd" />
          <stop offset="1" stopColor="#ffc39b" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#ffe1cd" />
          <stop offset="1" stopColor="#b4b2ed" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="var(--hero)" />
          <stop offset=".26" stopColor="var(--hero)" stopOpacity=".94" />
          <stop offset=".65" stopColor="var(--hero)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H850V180H0Z" />
      <circle cx="591" cy="78" r="43" fill="#ffdfa5" opacity=".32" />
      <circle cx="591" cy="78" r="33" fill="#fff6cf" />
      <path
        fill="#fff1ea"
        opacity=".64"
        d="M244 56Q285 50 314 52Q342 37 368 49L442 54ZM578 39Q636 35 648 30Q675 25 696 33L767 36ZM467 71L535 66 564 71Z"
      />
      <path
        fill="#c7b6df"
        d="M0 103L275 84 360 95 422 67 448 75 489 60 500 63 509 59 556 86 582 93 613 82 629 83 663 63 714 88 850 64V134H0"
      />
      <path
        fill="#a29eda"
        d="M0 89L287 70 328 84 357 76 377 84 400 83 489 104 519 95 537 99 553 96 597 113 648 88 675 84 723 60 735 63 770 44 850 61V136H0"
      />
      <path
        fill="#8585d0"
        d="M0 121L336 89 388 108 424 97 464 109 478 108 530 124 574 127 658 110 715 89 768 88 850 54V139H0"
      />
      <path fill="url(#lake)" d="M0 127H850V180H0Z" />
      <path
        fill="#fff0ce"
        d="M535 128H652L583 130 625 132 558 133 599 135 540 136 641 139 586 140 611 142 548 145 622 147 564 149 604 154 500 155 604 151 520 147 574 141 532 138 565 131Z"
      />
      <path
        fill="#696fc3"
        d="M0 115L332 101 410 121 440 120 529 138H0ZM850 70L740 106 718 108 684 124 606 135H850"
      />
      <path fill="#5059ac" d="M850 90L751 101 709 121 654 142 535 165 465 180H850Z" />
      <Pines y={157} offset={614} color="#5059ac" />
      <path fill="#3d478e" d="M850 95Q747 125 699 151T527 180H850Z" />
      <Pines y={189} offset={603} color="#3d478e" />
      <path fill="#293260" d="M850 123L771 141 677 180H850Z" />
      <Pines y={182} offset={707} color="#293260" />
      <path fill="#6668be" d="M0 80Q322 75 411 132L506 154 450 158 566 180H0Z" />
      <g stroke="#535285" fill="none" strokeWidth="1.8" strokeLinecap="round">
        <path d="M464 37q7 0 10 5q3-7 10-8M495 25q5 0 8 4q2-5 7-6M516 43q5 0 7 3q2-4 6-5" />
      </g>
      <path fill="url(#fade)" d="M0 0H850V180H0Z" />
    </svg>
  )
}
