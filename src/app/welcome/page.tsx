import type { Metadata } from "next"; import { redirect } from "next/navigation"; import { WorkspaceForm } from "@/client/account-forms"; import { Door } from "@/client/door"; import { pageUser } from "@/server/page";
export const metadata: Metadata = { title: "Set up your practice" };
export default async function Page() { if (!(await pageUser())) redirect("/sign-in"); return <Door title="Set up your practice"><p>Patients see this name on their plan. Were you invited? Open the link in your invitation instead.</p><WorkspaceForm /></Door>; }
