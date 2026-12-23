import type { Pet, PetLetter } from '../../types/domain';
import { formatDate } from '../../utils/format';

export function LetterCard({ letter, pet }: { letter: PetLetter; pet?: Pet }) {
  return (
    <article className="flex flex-col rounded-md border border-line bg-card px-6 pt-5 pb-4">
      <h3 className="font-letter text-xl font-bold">{letter.title}</h3>
      <p className="letter-paper mt-2 flex-1 font-letter text-lg">
        {letter.content}
      </p>
      <p className="mt-4 text-sm text-muted">
        {pet ? `${pet.name}, ` : ''}
        {formatDate(letter.createdAt)}
      </p>
    </article>
  );
}
