import { z } from "zod";

import { END_POINTS } from "@/constants/api/endpoints";
import { badgePositions, type CardAppearance } from "@/constants/appearance";
import serverFetch from "@/services/lib/serverFetch";

const url = process.env.NEXT_PUBLIC_API_BASE_URL + END_POINTS.APPEARANCE;
export const APPEARANCE_TAG = "appearance";
const card = z.object({
  badgeStyle: z.enum(["COMBINED", "NOTCH"]),
  badgePosition: z.enum(badgePositions),
});
const appearance = z.object({ blog: z.object({ postCard: card }) });

export async function getCardAppearance(): Promise<CardAppearance | null> {
  try {
    const response = await serverFetch<unknown>(url, {
      scope: "shared",
      next: { revalidate: 3600, tags: [APPEARANCE_TAG] },
      signal: AbortSignal.timeout(1500),
    });
    return appearance.parse(response).blog.postCard;
  } catch {
    // 독자는 기본 배치를 사용한다. 관리자는 저장된 설정을 모르는 상태에서 덮어쓰지 않는다.
    console.warn("[appearance] 공통 외관 설정을 불러오지 못했습니다.");
    return null;
  }
}

export async function updateCardAppearance(input: CardAppearance) {
  const postCard = card.strict().parse(input);
  const response = await serverFetch<unknown>(url, {
    method: "PATCH",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ blog: { postCard } }),
    signal: AbortSignal.timeout(5000),
  });
  return appearance.parse(response).blog.postCard;
}
