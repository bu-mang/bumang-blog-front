import { END_POINTS } from "@/constants/api/endpoints";
import serverFetch from "@/services/lib/serverFetch";
import { cache } from "react";

export type PublicEdition = {
  editionNo: number;
  title: string;
  createdAt: string;
  isBaseline: boolean;
};

type EditionArticle = PublicEdition & {
  postId: number;
  content: string;
  currentEdition: number;
};

function read<T>(path: string) {
  return serverFetch<T>(process.env.NEXT_PUBLIC_API_BASE_URL + path, {
    cache: "no-store",
    skipAuth: true,
  });
}

export const getPublicEditions = (id: number) =>
  read<PublicEdition[]>(END_POINTS.GET_POST_EDITIONS(id));

export const getPublicEdition = cache(async (id: number, edition: number) => {
  try {
    return await read<EditionArticle>(END_POINTS.GET_POST_EDITION(id, edition));
  } catch (err) {
    if (err instanceof Error && "status" in err && err.status === 404)
      return null;
    throw err;
  }
});
