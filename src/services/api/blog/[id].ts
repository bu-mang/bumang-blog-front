import { END_POINTS } from "@/constants/api/endpoints";
import ClientInstance from "@/services/lib/axios";

import {
  detailPost,
  listPost,
  type WireDetailPost,
  type WireListPost,
} from "@/utils/postVisibility";

export const getBlogAuthenticatedDetail = async (id: string) => {
  const res = await ClientInstance.get<WireDetailPost>(
    END_POINTS.GET_BLOG_DETAIL(id),
  );

  return detailPost(res.data);
};

// 조회수 +1 (백엔드가 { id, view } 반환). 세션당 1회 호출은 호출부에서 가드.
export const incrementPostView = async (id: number | string) => {
  const res = await ClientInstance.post<{ id: number; view: number | null }>(
    END_POINTS.POST_INCREMENT_VIEW(id),
  );
  return res.data;
};

export const getRelatedPosts = async (id: number) => {
  const res = await ClientInstance.get<WireListPost[]>(
    END_POINTS.GET_RELATED_POSTS(id),
  );

  return res.data.map(listPost);
};

export const getAdjacentPosts = async (id: number) => {
  const res = await ClientInstance.get<{
    previous: WireListPost | null;
    next: WireListPost | null;
  }>(END_POINTS.GET_ADJACENT_POSTS(id));

  return {
    previous: res.data.previous && listPost(res.data.previous),
    next: res.data.next && listPost(res.data.next),
  };
};
