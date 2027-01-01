import Link from "next/link"; import type { ReactNode } from "react"; import { Jaw } from "./jaw";
/** The frame of the pages before the app: sign in, sign up, reset, join. */
export function Door({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return <div className="door"><main><Link href="/" className="logo"><img src="/logo.svg" alt="Yearcrown, home" width="186" height="44" /></Link><h1>{title}</h1>{children}{foot && <div className="door-foot">{foot}</div>}</main><aside aria-hidden="true"><Jaw work={{ 1: "crown", 3: "crown" }} /></aside></div>;
}
