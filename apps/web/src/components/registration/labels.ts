import type { SeasonRegistration } from "@sm/contracts";
import {
  BASIS_LABELS,
  type DivisionBasis,
  rangeLabel,
  SPORT_LABELS,
  type Sport,
  type SwitchedItem,
  type WaiverKind,
} from "@sm/domain";

export const PAPER: Readonly<Record<WaiverKind, string>> = {
  concussion: "Concussion",
  liability: "Liability waiver",
  conduct: "Code of conduct",
  photo: "Photo release",
  equipment: "Equipment return",
  volunteer: "Volunteer duties",
};

export const QUESTION_LABELS: Record<SwitchedItem, string> = {
  second_guardian: "Second guardian",
  contact_2: "Second emergency contact",
  school: "School and district",
  doctor: "Doctor's name and phone",
  insurance: "Health insurance",
  jersey: "Jersey",
  pants: "Pants",
  helmet: "Helmet",
  height_weight: "Height and weight",
  tshirt: "T-shirt",
  shorts: "Shorts",
  tackle: "Tackle experience",
  jersey_numbers: "Jersey number, 3 choices",
  volunteer: "Volunteer roles",
  siblings: "Keep brothers and sisters together",
};

export const QUESTION_DETAILS: Record<SwitchedItem, string> = {
  second_guardian: "Name, email and phone for a second guardian",
  contact_2: "Name, relationship and phone",
  school: "Supports school and district records",
  doctor: "Asked so coaches can reach a doctor",
  insurance: "Carrier and policy details",
  jersey: "Ask whether the family needs a jersey",
  pants: "Ask whether the family needs pants",
  helmet: "Ask whether the family needs a helmet",
  height_weight: "Used for equipment fitting",
  tshirt: "Ask whether the family needs a T-shirt",
  shorts: "Ask whether the family needs shorts",
  tackle: "Prior tackle football experience",
  jersey_numbers: "Three jersey number choices",
  volunteer: "Ask which volunteer roles the family can fill",
  siblings: "Ask to keep brothers and sisters together",
};

/** Families may decline only the photo waiver. Every other assigned kind must be signed. */
export const REQUIRED_WAIVERS: ReadonlySet<WaiverKind> = new Set([
  "concussion",
  "liability",
  "conduct",
  "equipment",
  "volunteer",
]);

export const ALWAYS_ASKED = [
  {
    title: "Guardian's name, email, phone",
    detail: "The primary guardian contact for this sign-up",
  },
  {
    title: "Child's name and birth date",
    detail: "Used to place the child and check age",
  },
  { title: "Grade", detail: "Current school grade" },
  { title: "Division", detail: "The division this sign-up is for" },
  { title: "Home address", detail: "Where the child lives" },
  { title: "Emergency contact", detail: "Name, relationship and phone" },
  {
    title: "Allergies, conditions, medicines",
    detail: "Health details coaches need on the sideline",
  },
] as const;

export function sportLabel(sport: Sport): string {
  return SPORT_LABELS[sport];
}

export function divisionRange(basis: DivisionBasis, from: number, to: number): string {
  return rangeLabel(basis, from, to);
}

export function basisLabel(basis: DivisionBasis): string {
  return BASIS_LABELS[basis];
}

export function registrationStatus(registration: SeasonRegistration | null): {
  key: "draft" | "live" | "closed";
  label: string;
} {
  if (!registration || registration.state === "not_opened") return { key: "draft", label: "Draft" };
  if (registration.state === "open") return { key: "live", label: "Live" };
  return { key: "closed", label: "Closed" };
}

export function shortDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
