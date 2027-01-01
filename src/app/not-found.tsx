import { quiet } from "@/client/quiet";

// Next.js puts this page inside every other one, private links too. So it holds no name, no logo and no word about what we do.
export const metadata = quiet("Page not found");
export default function NotFound() {
  return <main className="mine"><h1>We can&apos;t find that page</h1><p>The link may be old or switched off. If someone sent it to you, ask them for a new one.</p><p><a className="button" href="/">Go to the home page</a></p></main>;
}
