import * as BlogItems from "@/assets/thumbnails/asBlogItem";
import * as PostBanners from "@/assets/thumbnails/compressed";
import { groupThumbnailKey } from "./groupThumbnail";

export function getThumbnailByGroup(
  groupSlug: string | null | undefined,
  as: "blogItem" | "postBanner" = "postBanner",
) {
  const key = groupThumbnailKey(groupSlug);
  return as === "blogItem" ? BlogItems[key] : PostBanners[key];
}
