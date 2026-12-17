import type { SiteLocale } from "@/lib/i18n-locales";

// 언어 메뉴에 쓰는 작은 국기 그림(3:2). 이모지는 기기마다 모양이 달라 쓰지 않는다.
// 바깥·안쪽 반지름을 번갈아 찍는 별 모양 꼭짓점. 별은 꼭지 5개, 대만 국기의 해는 12개다.
function rayPoints(cx: number, cy: number, outer: number, inner: number, rays: number, rotate = 0) {
  return Array.from({ length: rays * 2 }, (_, index) => {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = ((-90 + rotate + (index * 180) / rays) * Math.PI) / 180;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
}

function starPoints(cx: number, cy: number, outer: number, rotate = 0) {
  return rayPoints(cx, cy, outer, outer * 0.382, 5, rotate);
}

// 괘 하나: 막대 3개. broken이면 가운데가 끊긴 막대다.
function Trigram({ x, y, angle, broken }: { x: number; y: number; angle: number; broken: [boolean, boolean, boolean] }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} fill="#000">
      {broken.map((isBroken, index) => {
        const offset = (index - 1) * 1.1;
        return isBroken ? (
          <g key={index}>
            <rect x={-2.2} y={offset - 0.35} width={1.9} height={0.7} />
            <rect x={0.3} y={offset - 0.35} width={1.9} height={0.7} />
          </g>
        ) : (
          <rect key={index} x={-2.2} y={offset - 0.35} width={4.4} height={0.7} />
        );
      })}
    </g>
  );
}

function FlagShapes({ flag }: { flag: SiteLocale["flag"] }) {
  switch (flag) {
    case "kr":
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <g transform="rotate(33.7 15 10)">
            <path d="M10 10a5 5 0 0 1 10 0Z" fill="#cd2e3a" />
            <path d="M10 10a5 5 0 0 0 10 0Z" fill="#0047a0" />
            <circle cx="12.5" cy="10" r="2.5" fill="#cd2e3a" />
            <circle cx="17.5" cy="10" r="2.5" fill="#0047a0" />
          </g>
          <Trigram x={7.3} y={4.9} angle={-56.3} broken={[false, false, false]} />
          <Trigram x={22.7} y={15.1} angle={-56.3} broken={[true, true, true]} />
          <Trigram x={22.7} y={4.9} angle={56.3} broken={[true, false, true]} />
          <Trigram x={7.3} y={15.1} angle={56.3} broken={[false, true, false]} />
        </>
      );
    case "us":
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          {Array.from({ length: 7 }, (_, index) => (
            <rect key={index} y={index * (20 / 6.5)} width="30" height={20 / 13} fill="#b22234" />
          ))}
          <rect width="13" height={(20 / 13) * 7} fill="#3c3b6e" />
          {Array.from({ length: 12 }, (_, index) => (
            <circle key={index} cx={1.8 + (index % 4) * 3.1} cy={2 + Math.floor(index / 4) * 3.4} r="0.55" fill="#fff" />
          ))}
        </>
      );
    case "jp":
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <circle cx="15" cy="10" r="6" fill="#bc002d" />
        </>
      );
    case "cn":
      return (
        <>
          <rect width="30" height="20" fill="#ee1c25" />
          <polygon points={starPoints(5, 5, 3)} fill="#ffff00" />
          <polygon points={starPoints(10, 2, 1, 23)} fill="#ffff00" />
          <polygon points={starPoints(12, 4, 1, 45)} fill="#ffff00" />
          <polygon points={starPoints(12, 7, 1, 70)} fill="#ffff00" />
          <polygon points={starPoints(10, 9, 1, 21)} fill="#ffff00" />
        </>
      );
    case "tw":
      return (
        <>
          <rect width="30" height="20" fill="#fe0000" />
          <rect width="15" height="10" fill="#000095" />
          <polygon points={rayPoints(7.5, 5, 3.8, 2.3, 12)} fill="#fff" />
          <circle cx="7.5" cy="5" r="2" fill="#000095" />
          <circle cx="7.5" cy="5" r="1.7" fill="#fff" />
        </>
      );
  }
}

export default function FlagIcon({ flag, className = "h-4 w-6" }: { flag: SiteLocale["flag"]; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 30 20" className={`shrink-0 overflow-hidden rounded-[3px] ring-1 ring-slate-900/10 ${className}`}>
      <FlagShapes flag={flag} />
    </svg>
  );
}
