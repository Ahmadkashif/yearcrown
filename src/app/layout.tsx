import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./style.css";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: split dental treatment across two benefit years`, template: `%s | ${product.name}` },
  description: "For dental offices. Enter the treatments, the dentist's limits and the patient's benefits, and get the visit dates that cost the patient least, on one clear page.",
  openGraph: { siteName: product.name, type: "website", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Two benefit years side by side, with a crown in each, and what the patient pays" }] },
  twitter: { card: "summary_large_image" }, icons: { icon: "/icon.svg", apple: "/icon-192.png" },
});
/** The public address is known when the server runs, not when it is built. */
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#14264D", width: "device-width", initialScale: 1 };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><head><link rel="preload" href="/baloo.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /><link rel="preload" href="/nunito.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head><body>{children}</body></html>;
}
