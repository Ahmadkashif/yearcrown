import type { Metadata } from "next"; import Link from "next/link"; import { SignUpForm } from "@/client/account-forms"; import { Door } from "@/client/door";
export const metadata: Metadata = { title: "Create account" };
export default function Page() { return <Door title="Create your account" foot={<><p>Have an account? <Link href="/sign-in">Sign in</Link></p><p>By creating an account you agree to the <Link href="/terms">terms</Link> and the <Link href="/privacy">privacy notice</Link>.</p></>}><SignUpForm /></Door>; }
