"use client";
import { useRouter } from "next/navigation"; import type { BenefitRow } from "@/product/charts"; import { send } from "./send"; import { StandingForm } from "./standing-form";
export function NewChart({ benefits, today, first }: { benefits: BenefitRow[]; today: string; first: string }) {
  const router = useRouter();
  return <StandingForm benefits={benefits} button="Go on to the treatments" start={{ label: "", benefitId: benefits.length === 1 ? benefits[0].id : "", as_of: today, from_day: first, standing: { used: 0, deductibleMet: 0, carry: 0, waits: { A: null, B: null, C: null }, ends: null } }} save={async (s) => { const { chart } = await send<{ chart: { id: string } }>("/api/charts", s); router.push(`/app/charts/${chart.id}`); }} />;
}
