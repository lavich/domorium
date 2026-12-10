import type { ReactNode } from "react";

import {
  countOf,
  LAYOUT_STRUCTURES,
  LAYOUT_URI,
  tagOf,
  yamlPath,
  type Cardinality,
  type LayoutStructure,
} from "./layoutRecord";
import { PageShell } from "./PageShell";
import { PATHS } from "./paths";

const EXAMPLE = `0 HEAD
1 GEDC
2 VERS 7.0
1 SCHMA
2 TAG _DMR_LAYOUT ${LAYOUT_URI}
…
0 @DMR_LAYOUT@ _DMR_LAYOUT
1 _VERS 1
1 _CARD @I1@
2 _POS 0 0
1 _CARD @I12@
2 _POS 3.3 -1.5
1 _FAM @F3@
2 _POS 1.5 0.5
0 TRLR`;

const linked = (uris: Record<string, Cardinality>) =>
  Object.entries(uris).map(([uri, cardinality]) => ({
    tag: tagOf(uri),
    cardinality,
  }));

const code = "rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]";

function Code({ children }: { children: ReactNode }) {
  return <code className={code}>{children}</code>;
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="border-b">
      <div className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-10 leading-relaxed sm:px-8 sm:py-14">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

function Points({ children }: { children: ReactNode }) {
  return (
    <ul className="grid list-disc gap-2 pl-5 text-muted-foreground">
      {children}
    </ul>
  );
}

function Related({
  uris,
  none,
}: {
  uris: Record<string, Cardinality>;
  none: string;
}) {
  const related = linked(uris);
  return related.length === 0
    ? none
    : related.map((one) => (
        <span key={one.tag} className="mr-3 inline-block">
          <Code>{one.tag}</Code> {countOf(one.cardinality)}
        </span>
      ));
}

function StructureEntry({ structure }: { structure: LayoutStructure }) {
  return (
    <article
      id={structure.tag}
      className="grid scroll-mt-20 gap-3 rounded-xl border bg-card p-4 sm:p-5"
    >
      <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono text-base font-semibold">
          {structure.tag}
        </span>
        <span className="text-sm text-muted-foreground">{structure.label}</span>
      </h3>
      {structure.specification.map((paragraph) => (
        <p key={paragraph} className="text-sm text-muted-foreground">
          {paragraph}
        </p>
      ))}
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
        <dt className="font-medium">URI</dt>
        <dd className="font-mono text-[0.8rem] break-all text-muted-foreground">
          {structure.uri}
        </dd>
        <dt className="font-medium">Payload</dt>
        <dd className="font-mono text-[0.8rem] break-all text-muted-foreground">
          {structure.payload ?? "None"}
        </dd>
        <dt className="font-medium">Under</dt>
        <dd className="text-muted-foreground">
          <Related
            uris={structure.superstructures}
            none="The file, as a record"
          />
        </dd>
        <dt className="font-medium">Contains</dt>
        <dd className="text-muted-foreground">
          <Related uris={structure.substructures} none="No substructures" />
        </dd>
      </dl>
      <a
        href={yamlPath(structure)}
        className="text-sm font-medium text-primary hover:underline"
      >
        {structure.tag}.yaml
      </a>
    </article>
  );
}

export function LayoutRecordPage() {
  return (
    <PageShell current={PATHS.layoutV1}>
      <section className="border-b">
        <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:px-8 sm:py-20">
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-1 font-mono text-[0.7rem] text-accent-foreground">
            GEDCOM extension · version 1
          </span>{" "}
          <a
            href={PATHS.layout}
            className="ml-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Every version
          </a>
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
            lets a reader arrange the cards of a family graph by hand, and keeps
            the arrangement in the GEDCOM file itself, as one extension record.
            This page describes that record, so that any program can draw the
            same arrangement, or write one. Nothing else in the file depends on
            it.
          </p>
          <pre className="mt-8 overflow-x-auto rounded-xl border bg-card px-4 py-3 font-mono text-[0.78rem] leading-relaxed">
            {EXAMPLE}
          </pre>
        </div>
      </section>

      <Section id="declaration" title="Declaring and finding the record">
        <Points>
          <li>
            In a GEDCOM 7 file the record's tag is declared under{" "}
            <Code>HEAD.SCHMA</Code> as{" "}
            <Code>2 TAG _DMR_LAYOUT {LAYOUT_URI}</Code>, under the file's{" "}
            <Code>SCHMA</Code> where it has one, else under a new{" "}
            <Code>1 SCHMA</Code> at the end of <Code>HEAD</Code>. A declaration
            already there is left as it is. The tags inside the record are its
            own and need no declaration.
          </li>
          <li>
            A GEDCOM 5.5.1 file, or a file that states no version, carries no
            declaration.
          </li>
          <li>
            The record is the first top-level record, with an identifier, whose
            tag the file's <Code>SCHMA</Code> maps to <Code>{LAYOUT_URI}</Code>{" "}
            — a program may have renamed it — or, where no tag maps to that URI,
            whose tag is <Code>_DMR_LAYOUT</Code>.
          </li>
          <li>
            Domorium writes the tag <Code>_DMR_LAYOUT</Code> and the identifier{" "}
            <Code>@DMR_LAYOUT@</Code>, or the first of{" "}
            <Code>@DMR_LAYOUT2@</Code>, <Code>@DMR_LAYOUT3@</Code>, … that no
            other record has.
          </li>
        </Points>
      </Section>

      <Section id="record" title="The record">
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-2 font-medium">Tag</th>
                <th className="px-3 py-2 font-medium">Value</th>
                <th className="px-3 py-2 font-medium">Under</th>
              </tr>
            </thead>
            <tbody>
              {LAYOUT_STRUCTURES.map((structure) => (
                <tr key={structure.tag} className="border-t align-top">
                  <td className="px-3 py-2 font-mono text-[0.8rem]">
                    <a
                      href={`#${structure.tag}`}
                      className="underline underline-offset-4"
                    >
                      {structure.tag}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {structure.holds}
                  </td>
                  <td className="px-3 py-2 font-mono text-[0.8rem] text-muted-foreground">
                    {linked(structure.superstructures)
                      .map((parent) => parent.tag)
                      .join(", ") || "The file"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted-foreground">
          Domorium writes a <Code>_CARD</Code> for every person its graph shows,
          in the order the file declares them, and a <Code>_FAM</Code> only for
          a family node the reader moved by hand.
        </p>
      </Section>

      <Section id="places" title="The places">
        <Points>
          <li>
            <Code>_POS</Code> holds two numbers, <Code>x y</Code>, separated by
            one space. A writer gives each at most one digit after the point,
            with no exponent and never <Code>-0</Code>; a reader takes a number
            as an optional minus, digits, and optionally a point and more
            digits.
          </li>
          <li>
            <Code>x</Code> runs along a generation's row, toward its end;{" "}
            <Code>y</Code> runs across the generations, toward the younger.
            Generations themselves are not written: <Code>y</Code> is not a
            generation number, and a generation need not fall on a whole unit.
          </li>
          <li>
            Both are in one abstract unit, so the picture keeps its proportions:
            a distance of 1 is the same length either way. Domorium takes the
            width of a card and the gap to its neighbour in a row, in a graph
            drawn from top to bottom, as 1, so cards at <Code>1 1</Code>,{" "}
            <Code>2 1</Code> and <Code>3 1</Code> stand side by side, and a card
            at <Code>2 2</Code> stands below the middle one.
          </li>
          <li>
            All places share one origin, <Code>0 0</Code>. Only the differences
            between places carry meaning.
          </li>
          <li>
            The direction a graph is drawn in is not written. A program that
            draws its generations from left to right turns the places as it
            draws.
          </li>
        </Points>
      </Section>

      <Section id="drawing" title="Drawing at another card size">
        <p className="text-muted-foreground">
          Multiply both numbers by one coefficient of your own, taken from the
          size of your cards: the width of a card and the gap to its neighbour.
          With a coefficient of 240, <Code>_POS 3.3 -1.5</Code> puts the centre
          of that card 792 along the row from the origin and 360 toward the
          older generations.
        </p>
      </Section>

      <Section id="reading" title="Reading the record">
        <Points>
          <li>
            A person with no <Code>_CARD</Code> is placed as the program sees
            fit.
          </li>
          <li>
            A <Code>_CARD</Code> or <Code>_FAM</Code> that names no record of
            the file, a second one for the same record, and a <Code>_POS</Code>{" "}
            that is missing or is not two numbers are read as absent.
          </li>
          <li>
            A family with no <Code>_FAM</Code> has its node where the program
            puts it; Domorium puts it between the spouses.
          </li>
          <li>
            A record whose <Code>_VERS</Code> the program does not know, or that
            has no <Code>_VERS</Code>, is left as it is. Domorium then neither
            draws from it nor writes it, and lays the graph out itself.
          </li>
          <li>
            Where a file holds more than one layout record, the first is used
            and the others are left as they are.
          </li>
        </Points>
      </Section>

      <Section id="growing" title="Writing it, and how it grows">
        <Points>
          <li>
            A tag the program does not know is skipped when reading, and kept
            where it stands when writing: a line of the record, with its
            substructures, after the known lines; a line under a{" "}
            <Code>_CARD</Code> or <Code>_FAM</Code> under it, after its{" "}
            <Code>_POS</Code>, moving with it and removed together with it.
          </li>
          <li>
            A form that changes what an existing line means takes the next URI,{" "}
            <Code>…/gedcom/layout/v2</Code>, and <Code>_VERS 2</Code>; this URI
            keeps meaning version 1 for good. A later form that only adds tags,
            without changing what the ones on this page mean, keeps this URI and{" "}
            <Code>_VERS 1</Code> — a departure from the GEDCOM registries' rule
            that any revision but a patch takes a new URI, so that an added tag
            does not turn every reader's URI into an old one.
            <Code>_VERS</Code> is written as well, because a GEDCOM 5.5.1 file
            declares no URI.
          </li>
          <li>
            Domorium rewrites a record in place, changing only the lines of what
            moved, and writes a new one just before <Code>0 TRLR</Code>, or at
            the end of a file that has no trailer, with the file's own line
            ending.
          </li>
        </Points>
      </Section>

      <Section id="structures" title="Each structure">
        <p className="text-muted-foreground">
          Each structure is described below, and also in the FamilySearch GEDCOM
          YAML format the GEDCOM registries use, for a program to read. Only{" "}
          <Code>_DMR_LAYOUT</Code> is declared in a file; the others take their
          meaning from the record they stand in.
        </p>
        {LAYOUT_STRUCTURES.map((structure) => (
          <StructureEntry key={structure.tag} structure={structure} />
        ))}
      </Section>

      <Section id="removing" title="Removing it">
        <p className="text-muted-foreground">
          Deleting the record, its declaration where no other record needs it,
          and a <Code>SCHMA</Code> left empty, returns a graph to its automatic
          layout. Nothing else changes.
        </p>
      </Section>
    </PageShell>
  );
}
