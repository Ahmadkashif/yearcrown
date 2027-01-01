"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="plain"><h1>Something went wrong</h1><p>What you saved is safe.</p><p><button type="button" onClick={reset}>Try again</button></p></main>;
}
