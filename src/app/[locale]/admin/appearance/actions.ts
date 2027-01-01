"use server";

import { revalidateTag } from "next/cache";
import type { CardAppearance } from "@/constants/appearance";
import {
  APPEARANCE_TAG,
  updateCardAppearance,
} from "@/services/api/appearance.server";
import { getCurrentUser } from "@/services/api/auth/server";

export async function saveCardAppearance(input: CardAppearance) {
  if ((await getCurrentUser())?.role !== "host") return null;
  try {
    const saved = await updateCardAppearance(input);
    revalidateTag(APPEARANCE_TAG);
    return saved;
  } catch {
    return null;
  }
}
