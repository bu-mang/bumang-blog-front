"use client";

import dynamic from "next/dynamic";
import { parseBlockNoteContent } from "@/utils/contentFormat";
import { Skeleton } from "@/components/ui/skeleton";

const ArticleBody = dynamic(() => import("./articleBody"), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
});

export default function ArchivedBody({ content }: { content: string }) {
  return (
    <div className="w-full min-w-0 sm:px-[54px] lg:px-2 [&_.bn-editor]:px-0">
      <ArticleBody
        blockNoteContent={parseBlockNoteContent(content)}
        maskedBlockIds={[]}
        isAnon
        audienceMarkers={[]}
        isOwner={false}
      />
    </div>
  );
}
