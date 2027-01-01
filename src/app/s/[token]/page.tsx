import { Patient } from "@/client/patient"; import { quiet } from "@/client/quiet"; import type { Row } from "@/product/charts"; import { pageShare } from "@/server/page";
export const metadata = { ...quiet("A page for you"), referrer: "no-referrer" as const };
/** Nothing about the patient is on this page until the code is right. */
export default async function Page({ params }: PageProps<"/s/[token]">) { const { token } = await params, { workspaceName } = await pageShare<Row>("chart", token); return <Patient token={token} practice={workspaceName} />; }
