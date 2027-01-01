import type { Metadata } from "next"; import { TreatmentsDesk } from "@/client/treatments-desk"; import type { TreatmentRow } from "@/product/charts"; import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Fees" };
export default async function Page() { const ws = await pageWorkspace(); return <TreatmentsDesk list={ws.data.list<TreatmentRow>("treatment", { order: "name" })} />; }
