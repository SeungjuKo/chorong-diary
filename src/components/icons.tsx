import type { ReactNode, SVGProps } from 'react';
import type { CareKey, Mood } from '../lib/types';

// 선이 둥글고 도톰한 파스텔 스티커 아이콘 (흰 테두리 + 파스텔 면 + 로즈 브라운 선)
const INK = '#7A4E5E';

type P = { size?: number; className?: string } & Omit<SVGProps<SVGSVGElement>, 'children'>;

function Svg({ size = 24, children, className, ...rest }: P & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke={INK}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

const heartPath = 'M16 27c-1-.8-11-7.2-11-14a5.6 5.6 0 0 1 11-1.6A5.6 5.6 0 0 1 27 13c0 6.8-10 13.2-11 14Z';

export const HeartIcon = ({ filled = true, color = '#FF8FB6', ...p }: P & { filled?: boolean; color?: string }) => (
  <Svg {...p}>
    <path d={heartPath} fill={filled ? color : '#fff'} />
    {filled && <path d="M10 11.5a2.6 2.6 0 0 1 2.4-1.8" stroke="#fff" strokeWidth={1.8} />}
  </Svg>
);

export const HeartLockIcon = (p: P) => (
  <Svg {...p}>
    <path d="M11 13V9.5a5 5 0 0 1 10 0V13" strokeWidth={2.4} />
    <path d="M16 29c-.8-.6-10-6.1-10-12.2A4.8 4.8 0 0 1 16 15.4a4.8 4.8 0 0 1 10 1.4C26 22.9 16.8 28.4 16 29Z" fill="#FF8FB6" />
    <circle cx="16" cy="20.5" r="1.6" fill={INK} stroke="none" />
    <path d="M16 21.5v2.4" strokeWidth={1.8} />
  </Svg>
);

export const CalendarIcon = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="7" width="22" height="20" rx="6" fill="#FFEBF2" />
    <path d="M5.5 13h21" />
    <path d="M11 4.5v5M21 4.5v5" />
    <path d="M16 23.5c-.4-.3-4-2.5-4-4.9a2 2 0 0 1 4-.6 2 2 0 0 1 4 .6c0 2.4-3.6 4.6-4 4.9Z" fill="#FF8FB6" strokeWidth={1.6} />
  </Svg>
);

export const AlbumIcon = (p: P) => (
  <Svg {...p}>
    <rect x="9" y="5" width="17" height="19" rx="3" fill="#E4F7ED" transform="rotate(8 17 15)" />
    <rect x="5" y="8" width="17" height="19" rx="3" fill="#fff" transform="rotate(-6 13 17)" />
    <path d="M8.5 22.5l3.5-4 3 3 2-2 2.5 3" transform="rotate(-6 13 17)" />
    <circle cx="11" cy="14" r="1.8" fill="#FFD36E" transform="rotate(-6 13 17)" />
  </Svg>
);

export const HealthIcon = (p: P) => (
  <Svg {...p}>
    <path d={heartPath} fill="#E4F7ED" />
    <path d="M8 16h4l2-3.5 3 7 2-3.5h5" stroke="#469D6E" />
  </Svg>
);

export const KeyIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="16" r="6" fill="#FFF3C9" />
    <circle cx="11" cy="16" r="2" fill="#fff" />
    <path d="M17 16h10M23 16v4M26.5 16v3" />
  </Svg>
);

export const FeatherIcon = ({ color = '#FFB8CF', ...p }: P & { color?: string }) => (
  <Svg {...p}>
    <path d="M25 5C14 5 8 12 8 22l2 2c10 0 16-7 16-17Z" fill={color} />
    <path d="M6 27L19 13M11 19h5M14 15.5h5" />
  </Svg>
);

export const VetIcon = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="10" width="22" height="16" rx="5" fill="#E4F7ED" />
    <path d="M12 10V8a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <path d="M16 14.5v7M12.5 18h7" stroke="#469D6E" strokeWidth={2.6} />
  </Svg>
);

export const ScaleIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 25a10 10 0 0 1 20 0Z" fill="#FFF3C9" />
    <path d="M16 25l4-5" />
    <path d="M10 25h12" />
    <circle cx="16" cy="9" r="3.5" fill="#FFD36E" />
    <path d="M16 12.5v3" />
  </Svg>
);

export const TrimIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="9.5" cy="22.5" r="4" fill="#EFE6FF" />
    <circle cx="22.5" cy="22.5" r="4" fill="#EFE6FF" />
    <path d="M12.5 20L22 6M19.5 20L10 6" />
  </Svg>
);

export const MoltIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 4c-5 4-6 10-3 15l3 1c4-3 5-10 0-16Z" fill="#B9E4C9" />
    <path d="M10 22l2-14" />
    <path d="M22 11c-4 2-5 7-3 11l2 .5c3-2 4-7 1-11.5Z" fill="#FFD9E6" />
    <path d="M20 25l1.5-11" />
  </Svg>
);

export const BathIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 16h22v3a7 7 0 0 1-7 7h-8a7 7 0 0 1-7-7Z" fill="#E3F1FF" />
    <circle cx="11" cy="10" r="2.6" fill="#fff" />
    <circle cx="17.5" cy="7.5" r="1.8" fill="#fff" />
    <circle cx="21" cy="12" r="2.2" fill="#fff" />
    <path d="M9 26l-1 2.5M23 26l1 2.5" />
  </Svg>
);

export const PoopIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="16" cy="16" r="11" fill="#FCEAF4" />
    <path d="M11 16.5l3.5 3.5 7-7.5" stroke="#E34B81" strokeWidth={2.6} />
  </Svg>
);

export const SeedIcon = (p: P) => (
  <Svg {...p}>
    <path d="M16 4c5 4 7 9 7 13a7 7 0 0 1-14 0c0-4 2-9 7-13Z" fill="#FFE3B8" />
    <path d="M16 8.5v13M12.5 14l3.5 2M19.5 14L16 16" />
  </Svg>
);

export const CameraIcon = (p: P) => (
  <Svg {...p}>
    <rect x="4" y="9" width="24" height="17" rx="6" fill="#FFEBF2" />
    <path d="M11 9l1.5-3h7L21 9" />
    <circle cx="16" cy="17.5" r="4.5" fill="#fff" />
    <circle cx="23.5" cy="13" r="1" fill={INK} stroke="none" />
  </Svg>
);

export const PlusIcon = (p: P) => (
  <Svg {...p}>
    <path d="M16 8v16M8 16h16" strokeWidth={3} />
  </Svg>
);

export const ChevronIcon = ({ dir = 'left', ...p }: P & { dir?: 'left' | 'right' }) => (
  <Svg {...p}>
    <path d={dir === 'left' ? 'M19 8l-8 8 8 8' : 'M13 8l8 8-8 8'} strokeWidth={3} />
  </Svg>
);

export const CloseIcon = (p: P) => (
  <Svg {...p}>
    <path d="M10 10l12 12M22 10L10 22" strokeWidth={3} />
  </Svg>
);

export const TrashIcon = (p: P) => (
  <Svg {...p}>
    <path d="M8 10h16l-1.5 14a3 3 0 0 1-3 2.6h-7a3 3 0 0 1-3-2.6Z" fill="#FFEBF2" />
    <path d="M6 10h20M13 10V7.5h6V10M14 15v6M18 15v6" />
  </Svg>
);

export const DownloadIcon = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="17" width="22" height="10" rx="5" fill="#E4F7ED" />
    <path d="M16 5v14M10.5 13.5L16 19l5.5-5.5" strokeWidth={2.4} />
  </Svg>
);

export const UploadIcon = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="17" width="22" height="10" rx="5" fill="#FFEBF2" />
    <path d="M16 20V6M10.5 11.5L16 6l5.5 5.5" strokeWidth={2.4} />
  </Svg>
);

export const PencilIcon = (p: P) => (
  <Svg {...p}>
    <path d="M7 25l1.5-6L21 6.5l4.5 4.5L13 23.5Z" fill="#FFF3C9" />
    <path d="M18 9.5l4.5 4.5M7 25l6-1.5" />
  </Svg>
);

export const SparkleIcon = ({ color = '#FFD36E', ...p }: P & { color?: string }) => (
  <Svg {...p}>
    <path d="M16 4c1 6 3 9 9 12-6 3-8 6-9 12-1-6-3-9-9-12 6-3 8-6 9-12Z" fill={color} strokeWidth={1.8} />
  </Svg>
);

export const BirdIcon = (p: P) => (
  <Svg {...p}>
    <path d="M9 26c0-8 2-15 8-16 4-.5 7 2.5 7 6 0 6-5 10-11 10Z" fill="#9ED9B0" />
    <circle cx="17" cy="9.5" r="5.5" fill="#B7A7A0" />
    <circle cx="18.5" cy="8.5" r="1.2" fill={INK} stroke="none" />
    <path d="M22 9.5c2 .3 3 1.6 2.6 3.2L22 12" fill="#8C7A73" />
    <circle cx="15" cy="12" r="1.4" fill="#FF9FBE" stroke="none" />
  </Svg>
);

export const CARE_ICONS: Record<CareKey, (p: P) => ReactNode> = {
  wing: p => <FeatherIcon {...p} />,
  vet: VetIcon,
  weight: ScaleIcon,
  trim: TrimIcon,
  molt: MoltIcon,
  bath: BathIcon,
  poop: PoopIcon,
  treat: SeedIcon,
};

// 기분 스탬프: 동그란 얼굴 도장
export function MoodStamp({ mood, size = 44 }: { mood: Exclude<Mood, ''>; size?: number }) {
  const fills: Record<string, string> = {
    excited: '#FFE38A',
    sweet: '#FFC2D6',
    sleepy: '#D9D2FF',
    grumpy: '#FFD0B5',
    fluffy: '#C8EED6',
  };
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {mood === 'fluffy' ? (
        <path d="M22 4l3 3.5 4.5-1.5 1 4.5 4.5 1-1.5 4.5L37 19l-3 3 3 3-3.5 3 1.5 4.5-4.5 1-1 4.5-4.5-1.5L22 40l-3-3.5-4.5 1.5-1-4.5-4.5-1 1.5-4.5L7 25l3-3-3-3 3.5-3L9 11.5l4.5-1 1-4.5L19 7.5Z" fill={fills[mood]} />
      ) : (
        <circle cx="22" cy="22" r="17" fill={fills[mood]} />
      )}
      <circle cx="13.5" cy="25.5" r="2.6" fill="#FF8FB6" stroke="none" opacity={0.7} />
      <circle cx="30.5" cy="25.5" r="2.6" fill="#FF8FB6" stroke="none" opacity={0.7} />
      {mood === 'excited' && (
        <>
          <path d="M14 18.5l2.5-2.5 2.5 2.5M25 18.5l2.5-2.5 2.5 2.5" />
          <path d="M16 25c2 4 10 4 12 0Z" fill="#fff" />
        </>
      )}
      {mood === 'sweet' && (
        <>
          <path d="M14 19c1.5-1.5 3.5-1.5 5 0M25 19c1.5-1.5 3.5-1.5 5 0" />
          <path d="M19.5 26c1.5 1.5 3.5 1.5 5 0" />
          <path d="M33 9.5c-.3-.2-3-1.8-3-3.6a1.5 1.5 0 0 1 3-.4 1.5 1.5 0 0 1 3 .4c0 1.8-2.7 3.4-3 3.6Z" fill="#FF6B9E" strokeWidth={1.4} />
        </>
      )}
      {mood === 'sleepy' && (
        <>
          <path d="M14 20h5M25 20h5" />
          <path d="M20 27h4" />
          <path d="M31 8h4l-4 4h4" strokeWidth={1.6} />
        </>
      )}
      {mood === 'grumpy' && (
        <>
          <path d="M14 17l5 2M30 17l-5 2" />
          <circle cx="17" cy="21.5" r="1.3" fill={INK} stroke="none" />
          <circle cx="27" cy="21.5" r="1.3" fill={INK} stroke="none" />
          <path d="M18.5 28c2-2 5-2 7 0" />
        </>
      )}
      {mood === 'fluffy' && (
        <>
          <circle cx="16.5" cy="20" r="1.6" fill={INK} stroke="none" />
          <circle cx="27.5" cy="20" r="1.6" fill={INK} stroke="none" />
          <path d="M19 25.5c1 1 2 1 3 0 1 1 2 1 3 0" />
        </>
      )}
    </svg>
  );
}

export const WorldIcon = (p: P) => <Svg {...p}>
  <path d="M10 29l6-15 6 15M7 29h18"/>
  <circle cx="16" cy="14" r="10" fill="#ffebf2"/>
  <path d="M16 4v20M7 9l18 10M7 19L25 9" strokeWidth="1.4"/>
  {[[16,4],[7,9],[25,9],[7,19],[25,19],[16,24]].map(([x,y],i)=>
    <circle key={i} cx={x} cy={y} r="2.8" fill={['#ff9dbb','#a9e7cd','#ffe389'][i%3]} strokeWidth="1.5"/>)}
  <circle cx="16" cy="14" r="3" fill="#ffcf65"/>
</Svg>;
