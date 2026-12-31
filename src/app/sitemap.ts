import type { MetadataRoute } from "next";
import { getAllPosts } from "@/services/api/blog/(list)";
import { locales, publicPostUrls, siteUrl } from "@/utils/blogSeo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages = locales.flatMap((locale) =>
    ["", "/blog", "/work", "/about", "/play"].map((path) => ({
      url: `${siteUrl}/${locale}${path}`,
    })),
  );
  return [
    ...staticPages,
    ...(await publicPostUrls((page, size) =>
      getAllPosts(page, size, {}, { skipAuth: true }),
    )),
  ];
}
