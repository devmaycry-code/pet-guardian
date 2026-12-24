import type { Page } from '../api/collection';
import { http } from '../api/http';
import type { CommentReportReason, TimelineComment } from '../types/domain';

interface ApiComment {
  id: number;
  content: string;
  author: { name: string; caretaker: boolean };
  mine: boolean;
  can_delete: boolean;
  created_at: string;
}

const mapComment = (comment: ApiComment): TimelineComment => ({
  id: String(comment.id),
  content: comment.content,
  author: comment.author,
  mine: comment.mine,
  canDelete: comment.can_delete,
  createdAt: comment.created_at,
});

export const commentsService = {
  /** Newest first. */
  async list(postId: string, page = 1): Promise<Page<TimelineComment>> {
    const { data } = await http.get<{ result: Page<ApiComment> }>(
      `/timeline/${postId}/comments`,
      { params: { page } },
    );

    return { data: data.result.data.map(mapComment), meta: data.result.meta };
  },

  async create(postId: string, content: string) {
    const { data } = await http.post<{ result: ApiComment }>(
      `/timeline/${postId}/comments`,
      { content },
    );

    return mapComment(data.result);
  },

  async remove(commentId: string) {
    await http.delete(`/comments/${commentId}`);
  },

  async report(commentId: string, reason: CommentReportReason, description: string) {
    await http.post('/reports', {
      target_type: 'comment',
      target_id: Number(commentId),
      reason,
      description: description.trim() || null,
    });
  },
};
