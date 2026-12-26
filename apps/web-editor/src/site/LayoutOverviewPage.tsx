import { ArrowRightIcon } from "lucide-react";

import { LAYOUT_URI } from "./layoutRecord";
import { PageShell } from "./PageShell";
import { PATHS } from "./paths";

const VERSIONS = [
  {
    version: 1,
    href: PATHS.layoutV1,
    uri: LAYOUT_URI,
    state: "Current",
    summary:
      "Cards and family nodes placed in one abstract unit from a shared origin, written to a tenth.",
  },
];

export function LayoutOverviewPage() {
  return (
    <PageShell current={PATHS.layout}>
      <section className="border-b">
        <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-8 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 font-mono text-[0.7rem] text-accent-foreground">
            GEDCOM extension
          </span>
          <h1 className="mt-6 text-[2.1rem] leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
            The graph layout record
          </h1>
          <p className="mt-6 leading-relaxed text-muted-foreground">
            <a
              href={PATHS.obsidian}
              className="text-foreground underline underline-offset-4"
            >
              Domorium for Obsidian
            </a>{" "}
            keeps a family graph arranged by hand in the GEDCOM file itself, as
            one extension record, <code className="font-mono">_DMR_LAYOUT</code>
            . Each form of the record that changes what an existing line means
            has a URI and a page of its own; a form that only adds tags keeps
            its version.
          </p>
        </div>
      </section>

      <section>
        <div className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-10 sm:px-8 sm:py-14">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Versions
          </h2>
          <ul className="grid gap-4">
            {VERSIONS.map((one) => (
              <li
                key={one.version}
                className="grid gap-2 rounded-xl border bg-card p-4 sm:p-5"
              >
                <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-base font-semibold">
                    Version {one.version}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {one.state}
                  </span>
                </h3>
                <p className="text-sm text-muted-foreground">{one.summary}</p>
                <p className="font-mono text-[0.8rem] break-all text-muted-foreground">
                  {one.uri}
                </p>
                <a
                  href={one.href}
                  className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  The graph layout record, version {one.version}
                  <ArrowRightIcon className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </PageShell>
  );
}
