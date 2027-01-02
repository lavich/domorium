/**
 * The part of a date the grammar cannot express: `31 FEB` is two well-formed
 * tokens naming a day February does not have.
 *
 * Which calendars there are and which months each takes is the schema's, read
 * through calendars.ts. What is here is the arithmetic the specification never
 * states: how long a month is, and which years February gets a 29th in.
 * GREGORIAN and JULIAN share the twelve month tags and their lengths and differ
 * only in that rule, which is why one table serves both.
 *
 * The year neither calendar numbers, 0, is judged on what a grammar read
 * instead, as only the grammar knows which token is the year.
 */

import { GedcomScheme } from "../schemes/schema-types";
import type { GedcomDate } from "../types/date";
import { calendarNamed, dateTokens, DEFAULT_CALENDAR } from "./calendars";
import { isEpoch } from "./epoch";
import {
  emptyExtensions,
  ExtensionContext,
  isExtensionTag,
  resolveTag,
} from "./extensions";

export const LENGTHS: Record<string, number> = {
  JAN: 31,
  FEB: 29,
  MAR: 31,
  APR: 30,
  MAY: 31,
  JUN: 30,
  JUL: 31,
  AUG: 31,
  SEP: 30,
  OCT: 31,
  NOV: 30,
  DEC: 31,
};

// The calendars whose arithmetic LENGTHS states. A date in any other is left
// alone rather than judged by the Gregorian year.
const CHECKED_CALENDARS = new Set([DEFAULT_CALENDAR, "JULIAN"]);
const INTEGER = /^\d+$/u;

// Every word that ends one <DATE> and begins the next, in either dialect. A
// calendar binds to the date that follows it, so the date after one of these
// names its own or is Gregorian. No calendar, month or epoch spells any of them.
const SEPARATORS = new Set([
  "ABT",
  "AFT",
  "AND",
  "BEF",
  "BET",
  "CAL",
  "EST",
  "FROM",
  "INT",
  "TO",
]);

export interface ImpossibleYear {
  year: number;
  calendar: string;
}

export interface ImpossibleDay {
  day: number;
  month: string;
  /** What the month does have, for a message that says more than "wrong". */
  length: number;
}

export function isLeapYear(year: number, calendar: string): boolean {
  if (year % 4 !== 0) {
    return false;
  }
  return calendar === "JULIAN" || year % 100 !== 0 || year % 400 === 0;
}

export function daysInMonth(
  month: string,
  year: number | null,
  calendar: string,
): number | null {
  const length = Object.hasOwn(LENGTHS, month) ? LENGTHS[month] : undefined;
  if (length === undefined) {
    return null;
  }
  if (month !== "FEB" || year === null) {
    return length;
  }
  return isLeapYear(year, calendar) ? 29 : 28;
}

function withoutPhrases(value: string): string {
  return value.replace(/\([^()]*\)/gu, " ");
}

export function impossibleDays(
  scheme: GedcomScheme,
  value: string,
  extensions: ExtensionContext = emptyExtensions(),
): ImpossibleDay[] {
  const tokens = dateTokens(withoutPhrases(value)).map((token) =>
    resolveTag(extensions, token),
  );
  const found: ImpossibleDay[] = [];
  let calendar: string = DEFAULT_CALENDAR;

  for (let at = 0; at < tokens.length; at += 1) {
    const token = tokens[at];
    if (SEPARATORS.has(token)) {
      calendar = DEFAULT_CALENDAR;
      continue;
    }
    const named = calendarNamed(scheme, token);
    if (named !== null) {
      calendar = named;
      continue;
    }
    // An extension calendar is not ours to judge. An extension month without a
    // day, or an epoch, ends its date, so taking either for one changes nothing.
    if (isExtensionTag(token)) {
      calendar = token;
      continue;
    }
    const month = tokens[at + 1];
    if (
      !CHECKED_CALENDARS.has(calendar) ||
      !INTEGER.test(token) ||
      month === undefined ||
      !Object.hasOwn(LENGTHS, month)
    ) {
      continue;
    }

    // Rather than answer what a leap year is before the common era, or in an
    // extension epoch, which numbers its years its own way.
    const epoch = tokens[at + 3];
    const year =
      INTEGER.test(tokens[at + 2] ?? "") &&
      !isEpoch(epoch) &&
      !(epoch !== undefined && isExtensionTag(epoch))
        ? Number(tokens[at + 2])
        : null;
    const length = daysInMonth(month, year, calendar);
    const day = Number(token);
    if (length !== null && (day < 1 || day > length)) {
      found.push({ day, month, length });
    }
    at += 1;
  }

  return found;
}

/**
 * Judged on what a grammar read rather than on tokens: only the grammar knows
 * that `0BC` is a year and an epoch, or that `_CAL 0` is not Gregorian.
 */
export function impossibleYears(dates: GedcomDate[]): ImpossibleYear[] {
  return (
    dates
      // An extension epoch numbers its years its own way.
      .filter(
        ({ calendar, year, epoch }) =>
          year === 0 &&
          CHECKED_CALENDARS.has(calendar) &&
          (epoch === undefined || epoch === "BCE"),
      )
      .map(({ year, calendar }) => ({ year, calendar }))
  );
}
