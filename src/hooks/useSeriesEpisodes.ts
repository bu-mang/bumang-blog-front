"use client";

import { useQuery } from "@tanstack/react-query";
import ClientInstance from "@/services/lib/axios";
import { END_POINTS } from "@/constants/api/endpoints";
import { useAuth } from "@/contexts/AuthContext";
import type { PostListItemType } from "@/types";

export function useSeriesEpisodes(
  seriesId: number | null | undefined,
  enabled: boolean,
) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["posts", "series", "episodes", seriesId, user?.role ?? null],
    queryFn: async () =>
      (
        await ClientInstance.get<PostListItemType[]>(
          `${END_POINTS.GET_POST_SERIES}/${seriesId}/episodes`,
        )
      ).data,
    enabled: enabled && !!seriesId,
    staleTime: Infinity,
    retry: false,
  });
}
