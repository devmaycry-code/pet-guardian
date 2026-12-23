import { http } from '../api/http';
import { usePetStore } from '../context/pet-store';
import type { TimelinePost } from '../types/domain';

type LikeResponse = {
  result: { liked: boolean; likes_count: number };
};

export const likeService = {
  async setLiked(post: TimelinePost, liked: boolean) {
    const url = `/timeline/${post.id}/like`;
    const { data } = await (liked
      ? http.post<LikeResponse>(url)
      : http.delete<LikeResponse>(url));
    const state = { liked: data.result.liked, likesCount: data.result.likes_count };

    usePetStore.getState().mergeRemoteTimelinePosts([{ ...post, ...state }]);
    return state;
  },
};
