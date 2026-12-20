import "@blocknote/mantine/style.css";
import { LAYOUT_PADDING_TOP } from "@/constants/layouts/layout";
import { cn } from "@/utils/cn";

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "blog-detail-grid grid h-fit grid-cols-10 gap-x-[1.5vw]",
        LAYOUT_PADDING_TOP,
        "px-[2vw] md:px-[6vw]",
      )}
    >
      {children}
    </section>
  );
}
