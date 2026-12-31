import { NextResponse } from "next/server";
import { camfit, openSession } from "@/services/camfit/server";

export const dynamic = "force-dynamic";

export function GET() {
  if (!camfit) return new NextResponse("캠핏 키가 없습니다", { status: 503 });
  const { url, state, codeVerifier } = camfit.startLogin();
  openSession({ pending: { state, codeVerifier } });
  return NextResponse.redirect(url);
}
