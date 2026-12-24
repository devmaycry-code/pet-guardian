import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { TimelinePost, TimelinePostType } from '../../types/domain';
import { formatDate } from '../../utils/format';
import { timelineTypeLabels } from '../../data/labels';
import { Comments } from './comments';
import { FundraiserCard } from './fundraiser-card';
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
  petSlug,
  focus,
  onDelete,
}: {
  posts: TimelinePost[];
  /** For lists of a single pet, whose posts do not carry it. */
  petSlug?: string;
  /** Update to bring into view, e.g. the one a notification is about. */
  focus?: { postId: string; comments: boolean };
  onDelete?: (post: TimelinePost) => void;
}) {
  const focused = useRef<HTMLLIElement>(null);
  const focusedId = focus?.postId;

  useEffect(() => {
    if (focusedId) {
      focused.current?.scrollIntoView({ block: 'start' });
    }
  }, [focusedId]);

  return (
    <ol className="relative space-y-7 before:absolute before:top-3 before:bottom-3 before:left-[1.1875rem] before:border-l-2 before:border-dashed before:border-[#9dbba7]">
      {posts.map((post) => {
        const { pet } = post;
        const isFocused = post.id === focusedId;

        return (
          <li
            key={post.id}
            ref={isFocused ? focused : undefined}
            className="relative flex scroll-mt-6 gap-4"
          >
            <span className="z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-care text-white">
              <Icon name={icons[post.type] ?? 'paw'} />
            </span>
            <div className="min-w-0 flex-1 pt-1">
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
              {post.fundraiser ? (
                <FundraiserCard
                  fundraiser={post.fundraiser}
                  petSlug={pet?.slug ?? petSlug}
                />
              ) : null}
              <div className="flex flex-wrap items-center gap-x-5">
                <LikeButton post={post} />
                <Comments
                  key={String(isFocused)}
                  initiallyOpen={isFocused && focus?.comments}
                  post={post}
                />
                {onDelete ? (
                  <button
                    aria-label={`Excluir: ${post.title}`}
                    className="link mt-1 min-h-11 text-danger"
                    onClick={() => onDelete(post)}
                    type="button"
                  >
                    Excluir
                  </button>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
