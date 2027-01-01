/** A molar from the side, with the work drawn on it. The same tooth is in the logo. */
export type Work = "crown" | "filling" | "root" | "out" | "clean" | "bridge" | "denture" | "plain";
export const workOf = (name: string): Work => { const n = name.toLowerCase(); return /root canal|endo/.test(n) ? "root" : /crown|onlay/.test(n) ? "crown" : /bridge|pontic/.test(n) ? "bridge" : /denture|partial/.test(n) ? "denture" : /fill|composite|amalgam|buildup|core/.test(n) ? "filling" : /remov|extract/.test(n) ? "out" : /clean|checkup|exam|polish|scal/.test(n) ? "clean" : "plain"; };
const BODY = "M14 30C8 18 14 7 25 8c5 .5 7 3 11 3s6-2.500 11-3c11-1 17 10 11 22-3 6-3 11-4 18-1.500 12-3 24-8 24-6 0-4-20-10-20S32 72 26 72c-5 0-6.500-12-8-24-1-7-1-12-4-18z";
export function Tooth({ work = "plain", size = 64 }: { work?: Work; size?: number }) {
  const line = { fill: "none", stroke: "var(--ink)", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="tooth" viewBox="0 0 72 80" width={size * 0.9} height={size} aria-hidden="true">
      <path d={BODY} fill={work === "out" ? "none" : "#fff"} stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" strokeDasharray={work === "out" ? "5 6" : undefined} />
      {work === "crown" && <path d="M14 30C8 18 14 7 25 8c5 .5 7 3 11 3s6-2.500 11-3c11-1 17 10 11 22-1.500 3-2.300 5.500-2.800 8.500-6 3-12-1-19.200-1s-13 4-19.200 1C16.300 35.500 15.500 33 14 30z" fill="var(--stone)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />}
      {work === "filling" && <path d="M24 9c2 9 6 12 12 12s10-3 12-12c-5 .3-7.500 2-12 2s-7-1.700-12-2z" fill="var(--stone)" stroke="var(--ink)" strokeWidth="2.500" strokeLinejoin="round" />}
      {work === "root" && <><path d="M30 24h12l-2 10 5 28M32 34l-6 28M30 24l2 10h8" {...line} stroke="var(--red)" strokeWidth="3.500" /></>}
      {work === "clean" && <path d="M22 20c3-4 6-4 8-3M50 24l3 5M55 18l5-3" {...line} stroke="var(--blue)" />}
      {work === "bridge" && <path d="M2 24h68" {...line} stroke="var(--stone)" strokeWidth="9" />}
      {work === "denture" && <path d="M6 40c18 8 42 8 60 0" {...line} stroke="var(--pink)" strokeWidth="8" />}
    </svg>
  );
}
