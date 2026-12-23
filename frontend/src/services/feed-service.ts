import type { Page } from '../api/collection';
import { http } from '../api/http';
import { mapRemoteTimelinePost } from '../api/mappers';
import type { TimelinePost } from '../types/domain';

type ApiTimelinePost = Parameters<typeof mapRemoteTimelinePost>[0];

export const feedService = {
  /** Updates of the pets the signed-in user follows, newest first. */
  async list(page = 1): Promise<Page<TimelinePost>> {
    const response = await http.get<{ result: Page<ApiTimelinePost> }>(
      '/feed',
      { params: { page } },
    );
    const { data, meta } = response.data.result;

    return { data: data.map(mapRemoteTimelinePost), meta };
  },
};
