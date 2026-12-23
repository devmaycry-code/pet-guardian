import { useState } from 'react';
import type { Pet } from '../../types/domain';

const looks = [
  { ground: '#cfe6d5', coat: '#b9713c', patch: '#f6e6d2' },
  { ground: '#ffe3b0', coat: '#5b4a42', patch: '#efe4da' },
  { ground: '#cfe3f0', coat: '#e0a458', patch: '#fff4e2' },
  { ground: '#f8d5c4', coat: '#8b8f94', patch: '#f3f3f1' },
];

function PetDrawing({ pet, className }: { pet: Pet; className: string }) {
  const seed = [...pet.slug].reduce(
    (sum, letter) => sum + letter.charCodeAt(0),
    0,
  );
  const { ground, coat, patch } = looks[seed % looks.length];
  const dark = '#2a211d';

  return (
    <svg
      aria-label={`Ilustração: ${pet.name} ainda não tem foto`}
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      viewBox="0 0 320 240"
    >
      <rect fill={ground} height="240" width="320" />
      <path d="M92 240c0-46 28-66 68-66s68 20 68 66Z" fill={coat} />
      <path d="M134 240c0-30 8-46 26-46s26 16 26 46Z" fill={patch} />
      {pet.species === 'cat' ? (
        <>
          <path d="M102 112 100 48l44 30ZM218 112l2-64-44 30Z" fill={coat} />
          <path d="M110 90 109 63l20 14ZM210 90l1-27-20 14Z" fill={patch} />
          <ellipse cx="160" cy="124" fill={coat} rx="62" ry="54" />
          <ellipse cx="160" cy="147" fill={patch} rx="27" ry="20" />
          <g stroke={dark} strokeLinecap="round" strokeWidth="2">
            <path d="M118 142 88 136M118 150l-30 4M202 142l30-6M202 150l30 4" />
          </g>
        </>
      ) : (
        <>
          <ellipse cx="160" cy="118" fill={coat} rx="58" ry="58" />
          <path
            d="M160 62c10 14 12 34 8 58h-16c-4-24-2-44 8-58Z"
            fill={patch}
          />
          <path
            d="M112 78c-26-8-42 14-40 48 1 20 12 28 22 22 14-9 18-40 24-58ZM208 78c26-8 42 14 40 48-1 20-12 28-22 22-14-9-18-40-24-58Z"
            fill="#43352e"
          />
          <ellipse cx="160" cy="146" fill={patch} rx="34" ry="27" />
        </>
      )}
      <circle cx="138" cy="118" fill={dark} r="6.5" />
      <circle cx="182" cy="118" fill={dark} r="6.5" />
      <circle cx="140" cy="116" fill="#fff" r="2" />
      <circle cx="184" cy="116" fill="#fff" r="2" />
      <path d="M151 135h18c1 7-5 11-9 11s-10-4-9-11Z" fill={dark} />
      <path
        d="M160 146v6c0 6-12 8-15 2M160 152c0 6 12 8 15 2"
        fill="none"
        stroke={dark}
        strokeLinecap="round"
        strokeWidth="2.5"
      />
    </svg>
  );
}

/** Without a real photo, shows a drawing instead of a generic photo of another animal. */
export function PetPhoto({
  pet,
  className = '',
  eager = false,
}: {
  pet: Pet;
  className?: string;
  eager?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);

  if (!pet.image || failedImage === pet.image) {
    return <PetDrawing className={className} pet={pet} />;
  }

  return (
    <img
      alt={`Foto de ${pet.name}`}
      className={`object-cover ${className}`}
      loading={eager ? 'eager' : 'lazy'}
      src={pet.image}
      onError={() => setFailedImage(pet.image)}
    />
  );
}
