import { Link } from 'react-router-dom';
import type { Pet, TimelinePost, TimelinePostType } from '../../types/domain';
import { formatDate } from '../../utils/format';
import { timelineTypeLabels } from '../../data/labels';
import { Icon, type IconName } from './icons';
import { LikeButton } from './like-button';

const icons: Partial<Record<TimelinePostType, IconName>> = {
  vaccine: 'syringe',
  health: 'syringe',
  milestone: 'star',
  treatment_completed: 'star',
  adoption: 'home',
};

/** Journey trail, from the most recent update to the oldest. */
export function Timeline({
  posts,
  pets = [],
}: {
  posts: TimelinePost[];
  pets?: Pet[];
}) {
  return (
    <ol className="relative space-y-7 before:absolute before:top-3 before:bottom-3 before:left-[1.1875rem] before:border-l-2 before:border-dashed before:border-[#9dbba7]">
      {posts.map((post) => {
        const pet = pets.find((entry) => entry.id === post.petId);

        return (
          <li key={post.id} className="relative flex gap-4">
            <span className="z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-care text-white">
              <Icon name={icons[post.type] ?? 'paw'} />
            </span>
            <div className="min-w-0 pt-1">
              <p className="text-sm text-muted">
                {pet ? (
                  <>
                    <Link className="link" to={`/pets/${pet.slug}`}>
                      {pet.name}
                    </Link>
                    {' · '}
                  </>
                ) : null}
                {timelineTypeLabels[post.type]} · {formatDate(post.createdAt)}
              </p>
              <h3 className="mt-0.5 text-xl">{post.title}</h3>
              <p className="mt-1 max-w-prose">{post.content}</p>
              <LikeButton post={post} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
