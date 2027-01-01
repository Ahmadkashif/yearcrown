import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const secure = process.env.APP_URL?.startsWith("https:");

/** Everything loads from our own address. Add a source here only when the product truly needs it. */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-src 'self'",
  "frame-ancestors 'self'",
].join("; ");

export default {
  serverExternalPackages: ["pdfkit"],
  poweredByHeader: false,
  // The title comes with the page, not after it.
  htmlLimitedBots: /.*/,
  // Without this, "next dev" writes AGENTS.md into the folder.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Lets tests build and run beside a development server.
  distDir: process.env.NEXT_DIST ?? ".next",
  headers: async () => [{
    // Files a customer uploaded carry their own, stricter policy.
    source: "/((?!api/files/).*)",
    headers: [
      { key: "content-security-policy", value: policy },
      { key: "x-content-type-options", value: "nosniff" },
      { key: "referrer-policy", value: "strict-origin-when-cross-origin" },
      { key: "permissions-policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
      ...(secure ? [{ key: "strict-transport-security", value: "max-age=31536000" }] : []),
    ],
  }, {
    // Share links are secrets: keep them out of search engines and out of the Referer other sites see.
    source: "/s/:path*",
    headers: [{ key: "referrer-policy", value: "same-origin" }, { key: "x-robots-tag", value: "noindex, nofollow" }],
  }],
} satisfies NextConfig;
