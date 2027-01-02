import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/services/api/auth/server";
import { canWritePost, editorPath } from "@/utils/editorMode";
import BlogEditInner from "@/components/pages/blog/edit/editInner";
import { getAllTags, getGroupedCategoryTree } from "@/services/api/blog/(list)";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit",
  robots: { index: false, follow: false },
};

export default async function BlogEditServerLayer({
  params,
}: {
  params: { locale: string };
}) {
  const user = await getCurrentUser();
  if (!canWritePost(user?.role)) {
    return redirect({ href: editorPath(user?.role), locale: params.locale });
  }

  // 조회 실패를 분류가 모두 삭제된 것으로 해석하면 기존 원고의 분류가 사라진다.
  const [groupLists, tagLists] = await Promise.all([
    getGroupedCategoryTree(),
    getAllTags(),
  ]);

  return <BlogEditInner groupLists={groupLists} tagLists={tagLists} />;
}
