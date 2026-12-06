import type { ReactNode } from "react";

export function PageHeader({ title, intro }: { title: string; intro: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      <p className="text-text-muted">{intro}</p>
    </header>
  );
}
