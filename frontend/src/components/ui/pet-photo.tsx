import { useState } from 'react';
import type { Pet } from '../../types/domain';
import { PetDrawing } from './pet-drawing';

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
