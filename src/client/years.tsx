import type { Bill } from "@/engine/types"; import { nextYear } from "@/engine/days"; import type { ItemIn } from "@/product/shapes"; import { day, nameOf, stops, usd, WHY } from "@/product/words"; import { Tooth, workOf } from "./tooth";
type Way = { done: { item: string; start: string; finish: string }[]; bill: Bill };
/** Benefit years side by side. Each has a trough of stone, as deep as the yearly maximum, that the treatments use up. */
export function Years({ items, way, max, carry = 0, used = 0, pick, picked, small, says = "patient pays" }: { items: ItemIn[]; way: Way; max: number | null; carry?: number; used?: number; pick?: (id: string) => void; picked?: string | null; small?: boolean; says?: string }) {
  const all = stops(items, way), first = way.bill.years[0]?.from;
  return (
    <ol className="years" data-small={small || undefined}>
      {way.bill.years.map((y, k) => {
        if (k === 0 && way.bill.years.length > 1 && all.length && all[0].day >= nextYear(y.from)) return null;
        const here = all.filter((s) => s.day >= y.from && s.day < nextYear(y.from)), room = max === null ? null : max + (k === 1 ? carry : 0), before = y.from === first ? used : 0, spent = room === null ? 0 : room - (y.left ?? 0), full = room !== null && y.left === 0;
        return (
          <li key={y.from} className="year">
            <h3>{y.from.slice(5) === "01-01" ? y.from.slice(0, 4) : `Year from ${day(y.from)}`}</h3>
            {room !== null && <><div className="trough" role="img" aria-label={`${usd(spent)} of ${usd(room)} used`}><i style={{ width: `${Math.min(100, (before / room) * 100)}%` }} data-old="" /><i style={{ width: `${Math.min(100, Math.max(0, (spent - before) / room) * 100)}%` }} /></div><p className="trough-say">{full ? `All ${usd(room)} used` : `${usd(y.left ?? 0)} of ${usd(room)} left`}{before > 0 && `, ${usd(before)} before this plan`}</p></>}
            <ul className="stops">{here.map((s) => <li key={s.day}><time dateTime={s.day}>{day(s.day).replace(/, \d{4}$/, "")}</time><ul>{s.parts.map((p) => {
              const inside = <><Tooth work={workOf(p.item.name)} size={small ? 44 : 56} /><span><b>{nameOf(p.item)}</b><small>{p.part === "first" ? `First visit${p.line ? "" : ", billed at the second"}.` : p.part === "last" ? `Second visit${p.line ? "" : ", billed at the first"}.` : ""}{p.item.did && (p.part !== "last" || p.item.did.finish) ? " Done." : ""}{p.line && p.line.why !== "none" ? ` ${WHY[p.line.why]}.` : ""}</small></span>{p.line ? <span className="you"><b>{usd(p.line.patient)}</b><small>{says}</small></span> : <span />}</>;
              return <li key={p.item.id + p.part}>{pick ? <button type="button" className="stop" data-on={picked === p.item.id || undefined} aria-pressed={picked === p.item.id} onClick={() => pick(p.item.id)}>{inside}</button> : <div className="stop">{inside}</div>}</li>; })}</ul></li>)}
              {!here.length && <li className="empty">No visits in this year</li>}</ul>
            <p className="year-sum"><span>{small ? "Your insurance" : "Insurance"} <b>{usd(y.plan)}</b></span><span>{small ? "You" : "Patient"} <b>{usd(y.patient)}</b></span></p>
          </li>
        );
      })}
    </ol>
  );
}
