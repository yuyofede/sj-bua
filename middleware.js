/**
 * Vercel Edge Middleware: holder interne filer og kildekode utilgjengelige.
 *
 * Vercel serverer statiske filer fra repoet før `rewrites` i vercel.json for
 * noen stier, så denne kjører før filsystemet og svarer 404 på alt som ikke
 * skal være offentlig. Bare nettsidene, css/, js/, assets/ og /api/ er åpne.
 */

export const config = {
  matcher: [
    "/lib/:path*",
    "/scripts/:path*",
    "/partials/:path*",
    "/wallet/:path*",
    "/assets/images/:path*",
    "/WALLET.md",
    "/README.md",
    "/package.json",
    "/package-lock.json",
    "/vercel.json",
    "/.gitignore",
    "/.vercelignore",
    "/logo-blanco.png",
  ],
};

export function middleware() {
  return new Response("Ikke funnet", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
