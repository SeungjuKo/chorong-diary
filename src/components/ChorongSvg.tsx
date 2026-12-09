// 그린칙 코뉴어 초롱이 폴백 캐릭터 (초록 날개 · 회갈색 비늘 가슴 · 발그레한 볼 · 붉은 꼬리)
const INK = '#5B3F49';

function Scales() {
  // 가슴의 회갈색 비늘 무늬
  const rows = [
    { y: 72, xs: [50, 60, 70] },
    { y: 79, xs: [45, 55, 65, 75] },
    { y: 86, xs: [50, 60, 70] },
  ];
  return (
    <g stroke="#9C8478" strokeWidth={1.6} fill="none" strokeLinecap="round">
      {rows.flatMap(r => r.xs.map(x => <path key={`${x}-${r.y}`} d={`M${x - 4} ${r.y}q4 4 8 0`} />))}
    </g>
  );
}

export function ChorongIdleSvg({ size = 84 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 120 138" aria-label="초롱이">
      {/* 꼬리 */}
      <path d="M44 104c-6 12-8 22-6 30 6-4 12-14 14-26Z" fill="#C2566B" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      {/* 몸통 */}
      <path d="M30 78c0-24 14-40 32-40s30 14 30 36c0 22-14 38-32 38S30 100 30 78Z" fill="#7FCB98" stroke={INK} strokeWidth={2.6} />
      {/* 가슴 */}
      <path d="M40 70c4-10 12-14 22-14s18 5 20 14c1 10-8 18-21 18S38 80 40 70Z" fill="#E9DAD0" />
      <Scales />
      {/* 배의 붉은 깃 */}
      <path d="M48 96c4 4 10 6 16 5 5-1 9-3 11-6-3-3-9-4-14-4-6 0-10 2-13 5Z" fill="#E58A98" opacity={0.85} />
      {/* 날개 */}
      <path d="M78 62c10 4 15 16 13 30-1 9-6 16-12 19-2-15-4-32-1-49Z" fill="#4FAE73" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M82 76c3 3 5 8 5 13M80 86c2 3 3 7 3 11" stroke="#2F7D50" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      {/* 머리 */}
      <circle cx="60" cy="38" r="26" fill="#8A7A73" stroke={INK} strokeWidth={2.6} />
      <path d="M38 28c6-12 16-17 26-16 10 1 18 8 20 18-8-6-18-9-28-8-7 1-13 3-18 6Z" fill="#6E5E58" />
      {/* 초록 볼 */}
      <path d="M40 44c2 10 10 16 20 16 6 0 11-2 14-6-4-6-10-9-17-9-7 0-12 0-17-1Z" fill="#8ED3A5" />
      {/* 눈 */}
      <circle cx="70" cy="36" r="8.5" fill="#fff" stroke={INK} strokeWidth={2.2} />
      <circle cx="71.5" cy="36.5" r="4.6" fill="#3A2830" />
      <circle cx="73.2" cy="34.6" r="1.6" fill="#fff" />
      {/* 부리 */}
      <path d="M80 40c8 0 12 5 11 11-1 4-4 6-7 6-1-5-3-9-6-11Z" fill="#7D6E6A" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
      {/* 볼터치 */}
      <ellipse cx="62" cy="50" rx="6" ry="3.6" fill="#FF9FBE" opacity={0.75} />
      {/* 발 */}
      <path d="M52 110v8m-4 0h8M66 110v8m-4 0h8" stroke="#B48F8F" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

export function ChorongFlySvg({ size = 84 }: { size?: number }) {
  return (
    <svg width={size * 1.3} height={size} viewBox="0 0 156 120" aria-label="날아가는 초롱이">
      {/* 뒤쪽 날개 */}
      <path d="M70 52C58 30 40 18 18 16c6 14 16 28 34 40Z" fill="#3E9A63" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      {/* 꼬리 */}
      <path d="M44 72C30 80 18 84 8 84c4-8 16-16 30-20Z" fill="#C2566B" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      {/* 몸통 */}
      <ellipse cx="74" cy="66" rx="34" ry="24" fill="#7FCB98" stroke={INK} strokeWidth={2.6} />
      <path d="M62 76c8 8 22 10 34 4 4-3 6-8 5-13-10 2-26 3-39 9Z" fill="#E9DAD0" />
      <g stroke="#9C8478" strokeWidth={1.6} fill="none" strokeLinecap="round">
        <path d="M72 78q4 3 8 0M82 76q4 3 8 0M77 72q4 3 8 0M88 71q4 3 8 0" />
      </g>
      {/* 앞쪽 날개 */}
      <path d="M78 56C80 30 92 12 112 4c0 16-6 34-20 50Z" fill="#4FAE73" stroke={INK} strokeWidth={2.4} strokeLinejoin="round" />
      <path d="M92 40c4-8 8-14 14-20M88 46c3-6 6-10 10-14" stroke="#2F7D50" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      {/* 머리 */}
      <circle cx="112" cy="54" r="20" fill="#8A7A73" stroke={INK} strokeWidth={2.6} />
      <path d="M95 46c5-9 12-13 20-12 7 1 13 6 15 13-6-4-14-6-21-5-5 1-10 2-14 4Z" fill="#6E5E58" />
      <path d="M96 58c2 8 8 12 16 12 4 0 8-2 10-5-3-4-8-7-13-7-5 0-9 0-13 0Z" fill="#8ED3A5" />
      <circle cx="119" cy="52" r="6.8" fill="#fff" stroke={INK} strokeWidth={2.2} />
      <circle cx="120.5" cy="52.4" r="3.6" fill="#3A2830" />
      <circle cx="121.8" cy="51" r="1.3" fill="#fff" />
      <path d="M128 56c7 0 10 4 9 9-1 3-3 5-6 5-1-4-2-7-5-9Z" fill="#7D6E6A" stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
      <ellipse cx="112" cy="64" rx="5" ry="3" fill="#FF9FBE" opacity={0.75} />
      {/* 접은 발 */}
      <path d="M70 88l-4 6M80 89l-2 6" stroke="#B48F8F" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
