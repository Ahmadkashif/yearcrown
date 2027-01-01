import type { Metadata } from "next";

/** The head of a page behind a private link. A title stays in the browser's history, and a chat shows the description, so neither may say
 *  who made the page or what it is about. Every value the root layout sets has to be set again here, or Next.js uses the layout's. */
export const quiet = (title: string): Metadata => ({
  title: { absolute: title }, description: title, robots: "noindex, nofollow",
  openGraph: { title, description: "", siteName: "", images: [] }, twitter: { card: "summary", title, description: "", images: [] },
});
