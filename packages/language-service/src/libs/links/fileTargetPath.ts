import type { GedcomDialect } from "@domorium/validator";

import { fileLinkKind } from "./documentLinks";
import { decodeFileTarget } from "./retargetFileLinks";

const DECODED_PATH = /^\.\.?$|[/\\:]/u;

/**
 * The root-relative path a relative FILE payload names, read from the folder of
 * the root-relative `documentPath`, or null where there is no such file to open.
 * `documentPath` is canonical: `/`-separated, with no `.`, `..` or empty segment.
 */
export function resolveFileTarget(
  documentPath: string,
  targetText: string,
  dialect: GedcomDialect | undefined,
): string | null {
  if (fileLinkKind(targetText, dialect) !== "file-relative") {
    return null;
  }
  const steps = payloadSteps(targetText, dialect);
  if (!steps) {
    return null;
  }
  const path = documentPath.split("/").slice(0, -1);
  for (const step of steps) {
    if (step === PARENT) {
      if (path.length === 0) {
        return null;
      }
      path.pop();
      continue;
    }
    // A host would read a decoded separator or parent as a path, not a name.
    if (step.opaque) {
      return null;
    }
    path.push(step.name);
  }
  return path.join("/");
}

/**
 * The document-relative path a relative FILE payload is read as, keeping a
 * leading `..`, so that payloads spelled differently compare as one file.
 */
export function fileTargetKey(
  targetText: string,
  dialect: GedcomDialect | undefined,
): string | null {
  const steps = payloadSteps(targetText, dialect);
  return steps && keyOf(steps);
}

/** The same key for a plain `/`-separated path, as a caller writes one. */
export function plainPathKey(path: string): string | null {
  const steps = stepsOf(path.split("/"), false);
  return steps && keyOf(steps);
}

const PARENT = Symbol("parent");

type Step = typeof PARENT | { name: string; opaque: boolean };

function payloadSteps(
  targetText: string,
  dialect: GedcomDialect | undefined,
): Step[] | null {
  const isGedcom7 = dialect === "7.0";
  return stepsOf(targetText.split(isGedcom7 ? "/" : /[/\\]/u), isGedcom7);
}

function stepsOf(segments: string[], isGedcom7: boolean): Step[] | null {
  const last = segments.at(-1);
  if (last === "" || last === "." || last === "..") {
    return null;
  }
  const steps: Step[] = [];
  for (const segment of segments) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === ".." && !isGedcom7) {
      steps.push(PARENT);
      continue;
    }
    const name = isGedcom7 ? decodeFileTarget(segment, "7.0") : segment;
    steps.push({ name, opaque: name !== segment && DECODED_PATH.test(name) });
  }
  return steps;
}

function keyOf(steps: Step[]): string {
  const path: string[] = [];
  for (const step of steps) {
    if (step !== PARENT) {
      path.push(step.name);
    } else if (path.length > 0 && path.at(-1) !== "..") {
      path.pop();
    } else {
      path.push("..");
    }
  }
  return path.join("/");
}

/**
 * How a document at `documentPath` spells the root-relative `path`, unescaped:
 * the inverse of `resolveFileTarget` in 5.5.1, and the form `moveFileLinks`
 * takes, which escapes it for GEDCOM 7.
 */
export function relativeFilePath(documentPath: string, path: string): string {
  const from = documentPath.split("/").slice(0, -1);
  const to = path.split("/");
  let shared = 0;
  while (
    shared < from.length &&
    shared < to.length - 1 &&
    from[shared] === to[shared]
  ) {
    shared += 1;
  }
  return [
    ...Array.from({ length: from.length - shared }, () => ".."),
    ...to.slice(shared),
  ].join("/");
}
