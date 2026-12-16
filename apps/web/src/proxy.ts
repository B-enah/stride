import { type NextRequest, NextResponse } from "next/server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function hasValidSession(cookieHeader: string | null): Promise<boolean> {
  if (!cookieHeader) {
    return false;
  }
  try {
    const response = await fetch(`${API_URL}/api/auth/get-session`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (!response.ok) {
      return false;
    }
    const body = (await response.json()) as { session?: unknown } | null;
    return Boolean(body?.session);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const cookieHeader = request.headers.get("cookie");
  if (!(await hasValidSession(cookieHeader))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/units/:path*", "/settings/:path*"],
};
