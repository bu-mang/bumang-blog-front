import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import Image from "next/image";
import { LuLockKeyhole } from "react-icons/lu";
import type { BlogCardProps } from "./index";

type Props = Pick<
  BlogCardProps,
  "index" | "thumbnailUrl" | "groupSlug" | "hideThumbnail"
> & {
  grid?: boolean;
};

export default function BlogItemImage({
  index,
  thumbnailUrl,
  groupSlug,
  hideThumbnail,
  grid,
}: Props) {
  // 이미지 자체가 없는 경우와 구분한다. 비공개 썸네일에는 그룹별 기본 이미지도 쓰지 않는다.
  if (hideThumbnail) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center bg-muted text-muted-foreground"
      >
        <LuLockKeyhole className="size-6" />
      </div>
    );
  }
  return (
    <Image
      src={thumbnailUrl || getThumbnailByGroup(groupSlug, "blogItem")}
      alt=""
      className={
        grid
          ? "object-cover object-top transition-all group-hover:scale-110"
          : "object-cover"
      }
      sizes={
        grid
          ? "(max-width: 768px) 300px, 400px"
          : "(max-width: 768px) 300px, 240px"
      }
      priority={index <= 6}
      fill
    />
  );
}
