import Link from "next/link"; import type { ReactNode } from "react"; import { Menu } from "@/client/menu"; import "./site.css";
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site"><a href="#main" className="skip">Skip to content</a>
      <header className="site-head"><Link href="/" className="logo"><img src="/logo.svg" alt="Yearcrown, home" width="190" height="30" /></Link><Menu><nav aria-label="Main"><Link href="/how-it-works">How it works</Link><Link href="/method">The sums</Link><Link href="/pricing">Pricing</Link><Link href="/help">Help</Link><Link href="/sign-in">Sign in</Link></nav></Menu></header>
      <main id="main">{children}</main>
      <footer className="site-foot"><img src="/logo-white.svg" alt="Yearcrown" width="190" height="30" /><p>Yearcrown suggests visit dates. The dentist decides what can wait, and the insurance decides what it pays.</p><nav aria-label="More"><Link href="/method">The sums</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></footer>
    </div>);
}
