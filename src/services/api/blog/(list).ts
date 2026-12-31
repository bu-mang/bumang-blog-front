import { END_POINTS } from "@/constants/api/endpoints";
import { listPost, type WireListPost } from "@/utils/postVisibility";
import serverFetch from "@/services/lib/serverFetch";
import { TagType, PaginatedResponseDto, PostListFilter } from "@/types";
import { GroupType } from "@/types/category";

// Group & Category 트리 조회 (ServerFetch)
export const getGroupedCategoryTree = async () => {
  const res = await serverFetch<GroupType[]>(
    process.env.NEXT_PUBLIC_API_BASE_URL +
      END_POINTS.GET_GROUP_CATEGORY_MENU_TREE,
    { cache: "no-store" },
  );

  return res;
};

// TAG 모두 조회 (ServerFetch)
export const getAllTags = async () => {
  const res = await serverFetch<TagType[]>(
    process.env.NEXT_PUBLIC_API_BASE_URL + END_POINTS.GET_ALL_TAGS,
    { cache: "no-store" },
  );

  return res;
};

export const getAllPosts = async (
  pageIndex: number,
  pageSize: number,
  filter: PostListFilter = {},
  options: { skipAuth?: boolean } = {},
) => {
  const res = await serverFetch<PaginatedResponseDto<WireListPost>>(
    process.env.NEXT_PUBLIC_API_BASE_URL +
      END_POINTS.GET_ALL_POSTS(pageIndex, pageSize, filter),
    { cache: "no-store", skipAuth: options.skipAuth },
  );

  return { ...res, data: res.data.map(listPost) };
};
