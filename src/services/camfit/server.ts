import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { CamfitPartner, type TokenSet } from "camfit-partner";

// 캠핏 로그인. 비밀 키를 쓰므로 서버에서만 부른다.
// 시험용이라 세션을 메모리에 둔다. 서버를 다시 켜면 로그아웃된다.
interface Session {
  pending?: { state: string; codeVerifier: string };
  tokens?: TokenSet;
}

const COOKIE = "camfit_sid";
const store = globalThis as typeof globalThis & {
  camfitSessions?: Map<string, Session>;
};
const sessions = (store.camfitSessions ??= new Map());

const { CAMFIT_CLIENT_ID, CAMFIT_KEY_ID, CAMFIT_SECRET } = process.env;
export const SITE_URL = process.env.CAMFIT_SITE_URL ?? "https://bumang.xyz";

export const camfit =
  CAMFIT_CLIENT_ID && CAMFIT_KEY_ID && CAMFIT_SECRET
    ? new CamfitPartner({
        clientId: CAMFIT_CLIENT_ID,
        keyId: CAMFIT_KEY_ID,
        secret: CAMFIT_SECRET,
        redirectUri: `${SITE_URL}/api/camfit/callback`,
        apiBase: process.env.CAMFIT_API_BASE,
        webBase: process.env.CAMFIT_WEB_BASE,
      })
    : null;

export function currentSession(): Session | undefined {
  return sessions.get(cookies().get(COOKIE)?.value ?? "");
}

/** 로그인할 때마다 세션 번호를 새로 만든다 */
export function openSession(session: Session): void {
  closeSession();
  const id = randomUUID();
  sessions.set(id, session);
  cookies().set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: SITE_URL.startsWith("https:"),
    path: "/",
  });
}

export function closeSession(): void {
  sessions.delete(cookies().get(COOKIE)?.value ?? "");
  cookies().delete(COOKIE);
}

export async function getCamfitUser() {
  const session = currentSession();
  if (!camfit || !session?.tokens) return null;
  try {
    session.tokens = await camfit.freshTokens(session.tokens, (next) => {
      session.tokens = next;
    });
    return await camfit.userInfo(session.tokens);
  } catch {
    return null;
  }
}
