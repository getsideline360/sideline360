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

export const ALWAYS_ASKED = [
  "Guardian's name, email, phone",
  "Child's name and birth date",
  "Grade",
  "Division",
  "Home address",
  "Emergency contact",
  "Allergies, conditions, medicines",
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
