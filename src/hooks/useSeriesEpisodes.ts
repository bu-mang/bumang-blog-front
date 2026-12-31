"use client";

import { useQuery } from "@tanstack/react-query";
import ClientInstance from "@/services/lib/axios";
import { END_POINTS } from "@/constants/api/endpoints";
import { useAuth } from "@/contexts/AuthContext";
import { listPost, type WireListPost } from "@/utils/postVisibility";

export function useSeriesEpisodes(
  seriesId: number | null | undefined,
  enabled: boolean,
) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["posts", "series", "episodes", seriesId, user?.role ?? null],
    queryFn: async () =>
      (
        await ClientInstance.get<WireListPost[]>(
          `${END_POINTS.GET_POST_SERIES}/${seriesId}/episodes`,
        )
      ).data.map(listPost),
    enabled: enabled && !!seriesId,
    // 목차를 다시 열 때 게시자가 바꾼 공개 범위를 다시 조회한다.
    staleTime: 0,
    retry: false,
  });
}
