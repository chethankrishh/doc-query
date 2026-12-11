import { NextResponse, type NextRequest } from "next/server";

// Optimistic page redirect only. The API validates the signed session on every protected request.
export function proxy(request: NextRequest) {
  if (request.cookies.has("docquery_session")) return NextResponse.next();

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/dashboard/:path*", "/documents/:path*", "/chat/:path*"],
};
