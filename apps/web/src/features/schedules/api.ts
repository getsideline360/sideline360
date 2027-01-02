import {
  AddEventsRequest,
  AddEventsResponse,
  CancelEventRequest,
  ChangeEventRequest,
  DeleteEventRequest,
  EventDetail,
  EventForm,
  EventVersionResponse,
  PreviewPracticesRequest,
  PreviewPracticesResponse,
  type RepeatRule,
  SeasonSchedule,
  TeamEventAnswers,
} from "@sm/contracts";
import type { z } from "zod";
import { createBrowserApiClient } from "@/lib/api";

type AddBody = z.infer<typeof AddEventsRequest>;
type CancelBody = z.infer<typeof CancelEventRequest>;
type ChangeBody = z.infer<typeof ChangeEventRequest>;

function seasonBase(orgId: string, seasonId: string): string {
  return `/v1/admin/orgs/${orgId}/seasons/${seasonId}`;
}

export async function fetchSeasonSchedule(
  orgId: string,
  seasonId: string,
  query: { divisionId?: string; teamId?: string; past?: boolean; cursor?: string },
): Promise<SeasonSchedule> {
  const params = new URLSearchParams();
  if (query.divisionId) params.set("divisionId", query.divisionId);
  if (query.teamId) params.set("teamId", query.teamId);
  if (query.past) params.set("past", "true");
  if (query.cursor) params.set("cursor", query.cursor);
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  return SeasonSchedule.parse(
    await createBrowserApiClient().get(`${seasonBase(orgId, seasonId)}/schedule${suffix}`),
  );
}

export async function fetchEventDetail(
  orgId: string,
  seasonId: string,
  teamId: string,
  eventId: string,
): Promise<EventDetail> {
  return EventDetail.parse(
    await createBrowserApiClient().get(
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/${eventId}`,
    ),
  );
}

export async function fetchEventAnswers(
  orgId: string,
  seasonId: string,
  teamId: string,
  eventId: string,
): Promise<TeamEventAnswers> {
  return TeamEventAnswers.parse(
    await createBrowserApiClient().get(
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/${eventId}/answers`,
    ),
  );
}

export async function fetchEventForm(
  orgId: string,
  seasonId: string,
  teamId: string,
): Promise<EventForm> {
  return EventForm.parse(
    await createBrowserApiClient().get(`${seasonBase(orgId, seasonId)}/teams/${teamId}/event-form`),
  );
}

export async function previewPractices(
  orgId: string,
  seasonId: string,
  teamId: string,
  body: RepeatRule,
): Promise<PreviewPracticesResponse> {
  return PreviewPracticesResponse.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/preview`,
      { body: PreviewPracticesRequest.parse(body) },
    ),
  );
}

export async function addEvents(
  orgId: string,
  seasonId: string,
  teamId: string,
  body: AddBody,
): Promise<AddEventsResponse> {
  return AddEventsResponse.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events`,
      { body: AddEventsRequest.parse(body) },
    ),
  );
}

export async function changeEvent(
  orgId: string,
  seasonId: string,
  teamId: string,
  eventId: string,
  body: ChangeBody,
): Promise<EventVersionResponse> {
  return EventVersionResponse.parse(
    await createBrowserApiClient().request(
      "PATCH",
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/${eventId}`,
      { body: ChangeEventRequest.parse(body) },
    ),
  );
}

export async function cancelEvent(
  orgId: string,
  seasonId: string,
  teamId: string,
  eventId: string,
  body: CancelBody,
): Promise<EventVersionResponse> {
  return EventVersionResponse.parse(
    await createBrowserApiClient().request(
      "POST",
      `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/${eventId}/cancel`,
      { body: CancelEventRequest.parse(body) },
    ),
  );
}

export async function deleteEvent(
  orgId: string,
  seasonId: string,
  teamId: string,
  eventId: string,
  expectedVersion: number,
): Promise<void> {
  await createBrowserApiClient().request(
    "POST",
    `${seasonBase(orgId, seasonId)}/teams/${teamId}/events/${eventId}/delete`,
    { body: DeleteEventRequest.parse({ expectedVersion }) },
  );
}
