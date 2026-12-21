import type { MetadataRoute } from "next";
import { getAllPosts } from "@/services/api/blog/(list)";
import { locales, publicPostUrls, siteUrl } from "@/utils/blogSeo";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = locales.flatMap((locale) =>
    ["", "/blog", "/work", "/about", "/play"].map((path) => ({
      url: `${siteUrl}/${locale}${path}`,
    })),
  );
  return [...staticPages, ...(await publicPostUrls(getAllPosts))];
}
