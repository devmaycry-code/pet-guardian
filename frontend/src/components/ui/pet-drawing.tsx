import type { ReactNode } from 'react';
import type { Pet, PetSpecies } from '../../types/domain';

interface Look {
  ground: string;
  coat: string;
  patch: string;
}

const looks: Look[] = [
  { ground: '#cfe6d5', coat: '#b9713c', patch: '#f6e6d2' },
  { ground: '#ffe3b0', coat: '#5b4a42', patch: '#efe4da' },
  { ground: '#cfe3f0', coat: '#e0a458', patch: '#fff4e2' },
  { ground: '#f8d5c4', coat: '#8b8f94', patch: '#f3f3f1' },
];

const dark = '#2a211d';

function Body({ coat, patch }: Look) {
  return (
    <>
      <path d="M92 240c0-46 28-66 68-66s68 20 68 66Z" fill={coat} />
      <path d="M134 240c0-30 8-46 26-46s26 16 26 46Z" fill={patch} />
    </>
  );
}

function Eyes({ y = 118, gap = 22 }: { y?: number; gap?: number }) {
  return (
    <>
      <circle cx={160 - gap} cy={y} fill={dark} r="6.5" />
      <circle cx={160 + gap} cy={y} fill={dark} r="6.5" />
      <circle cx={162 - gap} cy={y - 2} fill="#fff" r="2" />
      <circle cx={162 + gap} cy={y - 2} fill="#fff" r="2" />
    </>
  );
}

function Snout() {
  return (
    <>
      <path d="M151 135h18c1 7-5 11-9 11s-10-4-9-11Z" fill={dark} />
      <path
        d="M160 146v6c0 6-12 8-15 2M160 152c0 6 12 8 15 2"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
    </>
  );
}

function Whiskers() {
  return (
    <path
      d="M118 142 88 136M118 150l-30 4M202 142l30-6M202 150l30 4"
      stroke={dark}
      strokeLinecap="round"
      strokeWidth="2"
    />
  );
}

const drawings: Record<PetSpecies, (look: Look) => ReactNode> = {
  dog: (look) => (
    <>
      <Body {...look} />
      <ellipse cx="160" cy="118" fill={look.coat} rx="58" ry="58" />
      <path
        d="M160 62c10 14 12 34 8 58h-16c-4-24-2-44 8-58Z"
        fill={look.patch}
      />
      <path
        d="M112 78c-26-8-42 14-40 48 1 20 12 28 22 22 14-9 18-40 24-58ZM208 78c26-8 42 14 40 48-1 20-12 28-22 22-14-9-18-40-24-58Z"
        fill="#43352e"
      />
      <ellipse cx="160" cy="146" fill={look.patch} rx="34" ry="27" />
      <Eyes />
      <Snout />
    </>
  ),
  cat: (look) => (
    <>
      <Body {...look} />
      <path d="M102 112 100 48l44 30ZM218 112l2-64-44 30Z" fill={look.coat} />
      <path d="M110 90 109 63l20 14ZM210 90l1-27-20 14Z" fill={look.patch} />
      <ellipse cx="160" cy="124" fill={look.coat} rx="62" ry="54" />
      <ellipse cx="160" cy="147" fill={look.patch} rx="27" ry="20" />
      <Whiskers />
      <Eyes />
      <Snout />
    </>
  ),
  rabbit: (look) => (
    <>
      <Body {...look} />
      <g fill={look.coat}>
        <ellipse
          cx="136"
          cy="54"
          rx="17"
          ry="46"
          transform="rotate(-8 136 54)"
        />
        <ellipse
          cx="184"
          cy="54"
          rx="17"
          ry="46"
          transform="rotate(8 184 54)"
        />
        <ellipse cx="160" cy="126" rx="56" ry="52" />
      </g>
      <g fill={look.patch}>
        <ellipse
          cx="136"
          cy="56"
          rx="8"
          ry="34"
          transform="rotate(-8 136 56)"
        />
        <ellipse cx="184" cy="56" rx="8" ry="34" transform="rotate(8 184 56)" />
        <ellipse cx="160" cy="149" rx="27" ry="20" />
      </g>
      <path d="M153 154h14v11h-14Z" fill="#fff" />
      <path d="M160 154v11" stroke={dark} strokeWidth="1.5" />
      <Whiskers />
      <Eyes />
      <Snout />
    </>
  ),
  bird: (look) => (
    <>
      <path d="M96 240c-4-62 22-88 64-88s68 26 64 88Z" fill={look.coat} />
      <path d="M128 240c-2-40 10-58 32-58s34 18 32 58Z" fill={look.patch} />
      <path
        d="M156 66c-10-14-10-30 0-44 2 12 6 18 12 22 2-10 8-18 18-22-4 16-6 30-14 44Z"
        fill="#ffc83d"
      />
      <circle cx="160" cy="112" fill={look.coat} r="54" />
      <circle cx="122" cy="132" fill="#e8743b" r="11" />
      <circle cx="198" cy="132" fill="#e8743b" r="11" />
      <Eyes y={110} gap={26} />
      <path d="M144 122h32c0 16-8 28-16 34-8-6-16-18-16-34Z" fill="#ffc83d" />
      <path d="M146 134h28" stroke={dark} strokeWidth="2" />
    </>
  ),
  rodent: (look) => (
    <>
      <Body {...look} />
      <g fill={look.coat}>
        <circle cx="110" cy="80" r="28" />
        <circle cx="210" cy="80" r="28" />
        <ellipse cx="160" cy="126" rx="66" ry="54" />
      </g>
      <g fill={look.patch}>
        <circle cx="110" cy="80" r="15" />
        <circle cx="210" cy="80" r="15" />
        <ellipse cx="160" cy="150" rx="40" ry="24" />
      </g>
      <path d="M153 156h14v10h-14Z" fill="#fff" />
      <path d="M160 156v10" stroke={dark} strokeWidth="1.5" />
      <Whiskers />
      <Eyes gap={28} />
      <Snout />
    </>
  ),
  horse: (look) => (
    <>
      <path d="M104 240c0-50 18-84 56-84s56 34 56 84Z" fill={look.coat} />
      <path d="M122 74 116 30l30 24ZM198 74l6-44-30 24Z" fill={look.coat} />
      <path
        d="M160 42c34 0 48 22 46 54-2 28-8 48-10 74-2 22-16 34-36 34s-34-12-36-34c-2-26-8-46-10-74-2-32 12-54 46-54Z"
        fill={look.coat}
      />
      <path
        d="M160 74c8 20 10 50 6 76h-12c-4-26-2-56 6-76Z"
        fill={look.patch}
      />
      <path
        d="M160 34c20 4 26 20 20 46-8-10-14-14-20-14s-12 4-20 14c-6-26 0-42 20-46Z"
        fill="#43352e"
      />
      <ellipse cx="160" cy="176" fill={look.patch} rx="36" ry="28" />
      <Eyes y={108} gap={32} />
      <ellipse cx="146" cy="170" fill={dark} rx="4" ry="5.5" />
      <ellipse cx="174" cy="170" fill={dark} rx="4" ry="5.5" />
      <path
        d="M146 188c8 6 20 6 28 0"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
    </>
  ),
  reptile: () => (
    <>
      <path d="M48 240c0-86 42-136 112-136s112 50 112 136Z" fill="#7a5a34" />
      <path
        d="M160 104v36M104 122l22 34M216 122l-22 34M62 180l40 14M258 180l-40 14"
        stroke="#d9b26a"
        strokeLinecap="round"
        strokeWidth="6"
      />
      <path d="M112 240c0-30 18-44 48-44s48 14 48 44Z" fill="#5f8d4e" />
      <ellipse cx="160" cy="160" fill="#7fae63" rx="50" ry="46" />
      <Eyes y={150} gap={26} />
      <path
        d="M138 174c12 12 32 12 44 0"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <path
        d="M154 162v.1M166 162v.1"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="4"
      />
    </>
  ),
  fish: () => (
    <>
      <path
        d="M222 122c22-34 42-44 60-42-10 26-10 58 0 84-18 2-38-8-60-42Z"
        fill="#d9641f"
      />
      <path d="M126 76c18-32 50-38 74-28-6 14-8 24-6 38Z" fill="#d9641f" />
      <ellipse cx="146" cy="122" fill="#ee8a3c" rx="92" ry="56" />
      <path
        d="M112 72c14 30 14 70 0 100l-20-8c12-28 12-56 0-84Z"
        fill="#fff4e2"
      />
      <path d="M150 128c20-14 40-12 48 0-8 14-28 14-48 0Z" fill="#d9641f" />
      <circle cx="82" cy="110" fill={dark} r="7.5" />
      <circle cx="84.5" cy="107.5" fill="#fff" r="2.5" />
      <path
        d="M58 134c6 6 14 8 22 4"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <g fill="#fff" opacity=".8">
        <circle cx="40" cy="84" r="9" />
        <circle cx="56" cy="56" r="6" />
        <circle cx="38" cy="36" r="4" />
      </g>
      <path
        d="M0 214c40-16 80-16 120 0s80 16 200-4v30H0Z"
        fill="#fff"
        opacity=".55"
      />
    </>
  ),
  farm: (look) => (
    <>
      <Body {...look} patch="#fbf6ee" />
      <path
        d="M118 72c-20-4-28-18-24-36 10 12 20 16 36 20ZM202 72c20-4 28-18 24-36-10 12-20 16-36 20Z"
        fill="#e6d3ac"
      />
      <path
        d="M112 92c-22-14-44-10-56 4 14 18 36 22 58 14ZM208 92c22-14 44-10 56 4-14 18-36 22-58 14Z"
        fill={look.coat}
      />
      <path
        d="M160 54c36 0 54 22 52 56-2 34-20 62-52 62s-50-28-52-62c-2-34 16-56 52-56Z"
        fill="#fbf6ee"
      />
      <path
        d="M160 54c36 0 54 22 52 56-1 12-4 22-8 32-24-8-36-30-32-60 0-12-4-22-12-28Z"
        fill={look.coat}
      />
      <ellipse cx="160" cy="156" fill="#f0b8a4" rx="46" ry="29" />
      <Eyes y={110} gap={26} />
      <ellipse cx="144" cy="150" fill={dark} rx="4.5" ry="5.5" />
      <ellipse cx="176" cy="150" fill={dark} rx="4.5" ry="5.5" />
      <path
        d="M144 168c10 7 22 7 32 0"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
    </>
  ),
  other: ({ coat }) => (
    <g fill={coat} transform="translate(64 24) scale(8)">
      <ellipse cx="5" cy="11" rx="2" ry="2.7" />
      <ellipse cx="9.4" cy="6.4" rx="2" ry="2.8" />
      <ellipse cx="14.6" cy="6.4" rx="2" ry="2.8" />
      <ellipse cx="19" cy="11" rx="2" ry="2.7" />
      <path d="M12 11.5c-3 0-5.6 3.2-5.6 5.7 0 1.8 1.3 2.8 2.9 2.8 1.1 0 1.7-.5 2.7-.5s1.6.5 2.7.5c1.6 0 2.9-1 2.9-2.8 0-2.5-2.6-5.7-5.6-5.7Z" />
    </g>
  ),
};

/** Same drawings as the letter e-mails (`api/resources/images/mail`). */
export function PetDrawing({
  pet,
  className,
}: {
  pet: Pick<Pet, 'name' | 'slug' | 'species'>;
  className?: string;
}) {
  const seed = [...pet.slug].reduce(
    (sum, letter) => sum + letter.charCodeAt(0),
    0,
  );
  const look = looks[seed % looks.length];

  return (
    <svg
      aria-label={`Ilustração: ${pet.name} ainda não tem foto`}
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      viewBox="0 0 320 240"
    >
      <rect fill={look.ground} height="240" width="320" />
      {drawings[pet.species](look)}
    </svg>
  );
}
