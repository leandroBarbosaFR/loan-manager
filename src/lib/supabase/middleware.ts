import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/auth",
  "/forgot-password",
  "/privacy",
  "/terms",
  // Generated metadata icons must be fetchable without a session (iOS fetches
  // the apple-touch-icon unauthenticated when adding to the home screen).
  "/apple-icon",
  "/icon",
  // WhatsApp Cloud API calls this webhook unauthenticated; it verifies itself
  // (verify token on GET, app-secret signature on POST).
  "/api/whatsapp/webhook",
];

/**
 * Refreshes the Supabase session cookie and guards protected routes.
 * Unauthenticated requests to non-public paths are redirected to /login.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not run code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirectedFrom", pathname);
    return NextResponse.redirect(url);
  }

  // Force first-login password change before letting the user into the app.
  const mustChange = user?.user_metadata?.must_change_password === true;
  if (
    user &&
    mustChange &&
    pathname !== "/change-password" &&
    !pathname.startsWith("/auth")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/change-password";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Signed in but on the landing page or /login → send to the dashboard.
  if (user && (pathname === "/login" || pathname === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
