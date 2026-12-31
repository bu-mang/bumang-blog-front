import { NextRequest, NextResponse } from "next/server";
import {
  SITE_URL,
  camfit,
  closeSession,
  currentSession,
  openSession,
} from "@/services/camfit/server";

export async function GET(request: NextRequest) {
  const back = (result?: string) =>
    NextResponse.redirect(
      `${SITE_URL}/ko/stay${result ? `?login=${result}` : ""}`,
    );
  const pending = currentSession()?.pending;
  if (!camfit || !pending) return back("failed");
  try {
    const query = Object.fromEntries(request.nextUrl.searchParams);
    const tokens = await camfit.finishLogin(query, pending);
    if (tokens) openSession({ tokens });
    else closeSession();
    return back(tokens ? undefined : "cancelled");
  } catch {
    closeSession();
    return back("failed");
  }
}
