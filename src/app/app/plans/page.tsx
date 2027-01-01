import type { Metadata } from "next"; import { BenefitsDesk } from "@/client/benefits-desk"; import type { BenefitRow } from "@/product/charts"; import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Benefit plans" };
export default async function Page() { const ws = await pageWorkspace(); return <BenefitsDesk list={ws.data.list<BenefitRow>("benefit", { order: "name" })} />; }
