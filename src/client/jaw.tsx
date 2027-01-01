/** A row of teeth in stone, seen from the cheek. `work` marks teeth by place, 0 to 7. */
import { type Work } from "./tooth";
const T = [["M0 26c-3-12 4-20 13-18 4 1 7 1 11 0 9-2 16 6 13 18-2 10-3 14-5 34H5C3 40 2 36 0 26z", 40], ["M0 26c-3-12 4-20 13-18 4 1 7 1 11 0 9-2 16 6 13 18-2 10-3 14-5 34H5C3 40 2 36 0 26z", 40], ["M0 24C-1 13 6 7 14 7s15 6 14 17c-1 12-3 18-4 36H4C3 42 1 36 0 24z", 31], ["M0 24C-1 13 6 7 14 7s15 6 14 17c-1 12-3 18-4 36H4C3 42 1 36 0 24z", 31], ["M0 22C0 14 7 6 13 1c6 5 13 13 13 21 0 12-3 20-4 38H4C3 42 0 34 0 22z", 29], ["M0 10C0 5 3 4 11 4s11 1 11 6c0 16-3 26-4 50H4C3 36 0 26 0 10z", 25], ["M0 10C0 5 3 4 11 4s11 1 11 6c0 16-3 26-4 50H4C3 36 0 26 0 10z", 25], ["M0 10C0 5 3 4 11 4s11 1 11 6c0 16-3 26-4 50H4C3 36 0 26 0 10z", 25]] as const;
export function Jaw({ work = {}, gum = "var(--pink)" }: { work?: Record<number, Work>; gum?: string }) {
  let x = 9;
  return (
    <svg className="jaw" viewBox="0 0 256 92" aria-hidden="true">
      {T.map(([d, w], i) => { const at = x; x += w; const k = work[i]; return <g key={i} transform={`translate(${at} 6)`}><path d={d} fill={k === "crown" ? "#D99A00" : "#fff"} stroke="var(--ink)" strokeWidth="2.500" strokeLinejoin="round" />{k === "filling" && <path transform={`translate(${w / 2 - 20} 0)`} d="M11 9c1 7 4 9 8 9s7-2 8-9c-5 1-10 1-16 0z" fill="var(--ink)" />}{k === "root" && <path transform={`translate(${w / 2 - 20} 0)`} d="M18 18l-6 30M20 18l6 30" stroke="var(--red)" strokeWidth="3" strokeLinecap="round" />}</g>; })}
      <path d="M6 58c7-9 12-9 20-3 9 6 13-8 27-5 10 3 12 8 20 1 8-8 14-5 22 0 7 4 10-6 20-6s12 9 21 6c8-3 9-8 18-7 8 1 8 8 17 6 8-2 7-7 15-7s9 7 17 6 8-6 16-5 9 8 17 6 11-4 14 2 6 24 0 30-20 8-30 8H36C16 90 2 84 3 74c0-6 0-12 3-16z" fill={gum} stroke="var(--ink)" strokeWidth="2.500" strokeLinejoin="round" />
    </svg>
  );
}
