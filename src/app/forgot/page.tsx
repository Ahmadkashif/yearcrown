import type { Metadata } from "next"; import Link from "next/link"; import { ForgotForm } from "@/client/account-forms"; import { Door } from "@/client/door";
export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <Door title="Reset your password" foot={<p><Link href="/sign-in">Back to sign in</Link></p>}><ForgotForm /></Door>; }
