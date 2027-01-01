"use client";
import { useRouter } from "next/navigation";
import { Form } from "./form";
import { send } from "./send";

const plain = (zone: string) => zone.replaceAll("_", " ");
export function ZoneForm({ zone, us, other }: { zone: string; us: [zone: string, name: string][]; other: string[] }) {
  const router = useRouter();
  return (
    <Form button="Save time zone" action={async (v) => { await send("/api/workspace/zone", { zone: v.zone }, "PUT"); router.refresh(); return "Saved."; }}>
      <p data-part="field">
        <label htmlFor="zone">Time zone</label>
        <select id="zone" name="zone" defaultValue={zone}>
          <optgroup label="United States">{us.map(([z, name]) => <option key={z} value={z}>{name}</option>)}</optgroup>
          <optgroup label="All others">{other.map((z) => <option key={z} value={z}>{plain(z)}</option>)}</optgroup>
        </select>
      </p>
    </Form>
  );
}
