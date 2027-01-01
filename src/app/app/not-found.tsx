import Link from "next/link";
/** Inside the app only. The page for everyone else holds no word about what we do, because private links carry it too. */
export default function NotFound() {
  return <><h1>We can&apos;t find that page</h1><p>It may have been deleted, or the address is not complete.</p><p><Link className="button" href="/app">Go to your patients</Link></p></>;
}
