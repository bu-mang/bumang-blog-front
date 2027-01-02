import { getThumbnailByGroup } from "@/utils/getThumnailByGroup";
import Image from "next/image";
import { LuImageOff } from "react-icons/lu";
import CardBadge from "./CardBadge";
import type { BlogCardProps } from "./index";

// 피드는 모바일 2열, md부터 사이드바를 뺀 3열이다. 시리즈 장식도 같은 폭으로 요청한다.
export const FEED_IMAGE_SIZES = "(max-width: 767px) 48vw, 21vw";

type ImageProps = Pick<
  BlogCardProps,
  "index" | "thumbnailUrl" | "groupSlug" | "hideThumbnail" | "size"
> & {
  grid?: boolean;
};

type Props = ImageProps & Pick<BlogCardProps, "draftStatus" | "bodyLevel">;

export default function BlogItemImage({
  draftStatus,
  bodyLevel,
  ...image
}: Props) {
  return (
    <>
      {/* 노치까지 함께 잘라내면 둥근 모서리에 가느다란 이미지 테두리가 남는다. */}
      <div className="absolute inset-0 overflow-hidden rounded-lg bg-secondary">
        <Thumbnail {...image} />
      </div>
      <CardBadge bodyLevel={bodyLevel} draftStatus={draftStatus} />
    </>
  );
}

function Thumbnail({
  index,
  thumbnailUrl,
  groupSlug,
  hideThumbnail,
  grid,
  size,
}: ImageProps) {
  // 이미지 자체가 없는 경우와 구분한다. 비공개 썸네일에는 그룹별 기본 이미지도 쓰지 않는다.
  if (hideThumbnail) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 grid place-items-center bg-muted text-muted-foreground"
      >
        <LuImageOff className="size-6" />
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
        !grid
          ? "(max-width: 767px) clamp(120px, 32vw, 240px), min(22vw, 240px)"
          : size === "lg"
            ? "(max-width: 767px) 96vw, 29vw"
            : FEED_IMAGE_SIZES
      }
      priority={index <= 6}
      fill
    />
  );
}
