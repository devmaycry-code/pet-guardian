import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/auth-store';
import { likeService } from '../../services/like-service';
import type { TimelinePost } from '../../types/domain';
import { Icon } from './icons';

export function LikeButton({ post }: { post: TimelinePost }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const loggedIn = useAuthStore((state) => state.currentUser !== null);
  const [answer, setAnswer] = useState<{
    liked: boolean;
    likesCount: number;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const liked = loggedIn && (answer?.liked ?? post.liked ?? false);
  const likesCount = answer?.likesCount ?? post.likesCount ?? 0;

  const toggle = async () => {
    if (!loggedIn) {
      void navigate('/login', { state: { from: pathname + search } });
      return;
    }

    setSending(true);
    setFailed(false);

    try {
      setAnswer(await likeService.setLiked(post, !liked));
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3">
      <button
        aria-label={`Curtir: ${post.title}`}
        aria-pressed={liked}
        className={`-ml-3 inline-flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-3 font-semibold tabular-nums transition-colors hover:bg-care-soft disabled:opacity-55 ${liked ? 'text-care' : 'text-muted'}`}
        disabled={sending}
        onClick={() => {
          void toggle();
        }}
        type="button"
      >
        <Icon
          className={`size-5 ${liked ? 'fill-current' : ''}`}
          name="heart"
        />
        {likesCount || 'Curtir'}
      </button>
      <span className="sr-only">
        {likesCount} {likesCount === 1 ? 'curtida' : 'curtidas'}
      </span>
      {failed ? (
        <span className="text-sm text-danger" role="alert">
          Não foi possível curtir. Tente de novo.
        </span>
      ) : null}
    </div>
  );
}
