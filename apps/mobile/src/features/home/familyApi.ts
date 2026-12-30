import {
  type FamilyEvent,
  FamilyEventsResponse,
  NeedsYouResponse,
  type SetEventAnswers,
} from "@sm/contracts";
import { request } from "@/api/client";

export type { FamilyEvent, FamilyEventsResponse, NeedsYouResponse };

/** One page of the signed-in adult's family events (`GET /v1/family/events`, 015 contracts): the next page starts at `cursor`. */
export function familyEvents(
  cursor: string | undefined,
  limit: number,
): Promise<FamilyEventsResponse> {
  const q = new URLSearchParams();
  if (cursor) q.set("cursor", cursor);
  q.set("limit", String(limit));
  return request("GET", `/v1/family/events?${q.toString()}`, { response: FamilyEventsResponse });
}

/** The family's Going / Not going for one event (146). `startsAt` is the start the parent saw. */
export function setEventAnswers(eventId: string, body: SetEventAnswers): Promise<void> {
  return request("PUT", `/v1/family/events/${encodeURIComponent(eventId)}/answers`, { body });
}

/** What waits on the signed-in adult (`GET /v1/family/needs-you`, 016 contracts): open sign-ups. */
export function needsYou(): Promise<NeedsYouResponse> {
  return request("GET", "/v1/family/needs-you", { response: NeedsYouResponse });
}
