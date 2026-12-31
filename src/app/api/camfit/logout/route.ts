import { NextResponse } from "next/server";
import {
  SITE_URL,
  camfit,
  closeSession,
  currentSession,
} from "@/services/camfit/server";

export async function POST() {
  const tokens = currentSession()?.tokens;
  if (camfit && tokens) await camfit.logout(tokens).catch(() => {});
  closeSession();
  return NextResponse.redirect(`${SITE_URL}/ko/stay`, 303);
}
