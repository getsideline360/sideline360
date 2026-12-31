/**
 * Runner plans for the 015 flows (Home, Schedule list, five icon tabs). No new seed world: each journey runs on a world an earlier feature already seeds and checks, so the cast
 * is the specs' own (Priya Ortega, guardian of Leo, on 3rd–4th Navy; Luis Ortega, head coach of Navy; Marcus Reyes, an admin who also coaches 6th Navy).
 *  - `home-015-01-event-back` seeds two of Leo's events today (soon(), plans-011.ts); the other Home flows use 011's guardian seed (`sched-011-us5-guardian`: Fall 2027 starts tomorrow, Navy events at day+2 (cancelled for lightning), day+3 and day+4 (a game moved to 9:00 AM)), so
 *    no event falls today and the banner shows "Nothing on today" with the next event as its card; the bell flow uses 011's `urgentNoticeSeed` (Priya's pinned cancel notice).
 *  - `manage-015-01-coach-team` uses 011's head-coach seed (Luis on the phone, Navy practices and a game).
 * The flows carry no harness-check markers, so no plan has `checks` (validate counts them). Written and validated statically; NOT run (release blocker: phone runs).
 */
import { randomUUID } from "node:crypto";
import type { Persona } from "./harness.ts";
import { assert, type Plan } from "./plans.ts";
import {
  addEvent,
  game,
  kid,
  PLANS_011,
  practice,
  soon,
  TH,
  urgentNoticeSeed,
  world,
} from "./plans-011.ts";

const seedOf = (plans: Record<string, Plan>, key: string): Plan["seed"] => {
  const plan = plans[key];
  assert(plan, `plan ${key} exists`);
  return plan.seed;
};

export const PLANS_015: Record<string, Plan> = {
  // Two of Leo's events today, not ended when the flow runs, so the banner has two cards to swipe (E1 a practice, E2 a game): soon() puts them about two hours ahead
  // on the org clock, the second 30 minutes later. Past about 21:30 org time soon() falls to tomorrow, so they start at 20:00 and 20:30 instead and end at 23:59:
  // the family read keeps today's events until they end. The flow needs a few minutes before midnight, org time.
  "home-015-01-event-back": {
    seed: async (c) => {
      const w = await world(c, 0, true);
      const navy = `${TH} Navy`;
      const priya = w.priya as Persona;
      c.env.EMAIL = priya.email; // Priya is on the phone, not Hal
      await kid(c, w, priya, "Leo", "Ortega", navy);
      const soonest = soon(w.today);
      const s =
        soonest.date === w.today
          ? soonest
          : { date: w.today, start: "20:00", later: "20:30", end: "23:59" };
      c.env.E1_ID = await addEvent(c, navy, practice(s.date, s.start, s.end));
      c.env.E2_ID = await addEvent(c, navy, game(s.date, s.later, s.end, null));
    },
  },
  "home-015-02-full-schedule": {
    seed: async (c) => seedOf(PLANS_011, "sched-011-us5-guardian")(c),
  },
  "home-015-04-bell-notice": {
    seed: urgentNoticeSeed,
  },
  // 146: a practice three days ahead (E2), still to answer.
  "home-146-01-going-answer": {
    seed: async (c) => seedOf(PLANS_011, "sched-011-us5-guardian")(c),
  },
  // 156: 011's head-coach seed (Luis on the phone), with Priya's Going for Ava on the first practice.
  "sched-156-01-whos-coming": {
    seed: async (c) => {
      await seedOf(PLANS_011, "sched-011-us4-head-coach")(c);
      const priya = c.s.alice;
      const kids = await priya.get<{ children: { id: string }[] }>("/v1/children");
      const feed = await priya.get<{ items: { id: string; startsAt: string }[] }>(
        "/v1/family/events?limit=100",
      );
      const event = feed.body.items.find((i) => i.id === c.env.P1_ID);
      assert(event, "the first practice is in Priya's feed");
      const r = await priya.call("PUT", `/v1/family/events/${c.env.P1_ID}/answers`, {
        startsAt: event.startsAt,
        answers: [{ childId: kids.body.children[0]?.id, going: true }],
      });
      assert(r.status === 204, `the answer answered ${r.status}`);
    },
  },
  // 157: the same seed, with a message of Priya's about E2 in the Navy chat: the card that carries the bar.
  "sched-157-01-answer-in-chat": {
    seed: async (c) => {
      await seedOf(PLANS_011, "sched-011-us5-guardian")(c);
      const r = await c.s.alice.post(`/v1/chat/rooms/${c.env.NAVY_ID}/posts`, {
        postId: randomUUID(),
        text: "Who's in for this practice?",
        quotePostId: null,
        mentionAdultIds: [],
        eventId: c.env.E2_ID,
      });
      assert(r.status === 201, `chat post answered ${r.status}`);
    },
  },
  // 179: the same seed; Priya's message is about E3 (the game against Helotes Hawks, home, arrive 8:15 AM), and the game then moves
  // from 9:00 AM to 9:30 AM, so the card names the opponent and the arrive time and says what the time was.
  "sched-179-01-chat-card-game": {
    seed: async (c) => {
      await seedOf(PLANS_011, "sched-011-us5-guardian")(c);
      const r = await c.s.alice.post(`/v1/chat/rooms/${c.env.NAVY_ID}/posts`, {
        postId: randomUUID(),
        text: "See you at the game",
        quotePostId: null,
        mentionAdultIds: [],
        eventId: c.env.E3_ID,
      });
      assert(r.status === 201, `chat post answered ${r.status}`);
      await c.h.changeEventAs(
        c.s.ida,
        c.s.orgId,
        c.s.seasons["Fall 2027"] as string,
        c.env.NAVY_ID as string,
        c.env.E3_ID as string,
        { startTime: "09:30" },
      );
    },
  },
  // 158: the same seed with no events needed beyond it; Amanda Brooks is invited as Navy's Team Mom, accepts and writes in the Navy chat.
  "coach-158-01-team-mom-tag": {
    seed: async (c) => {
      await seedOf(PLANS_011, "sched-011-us5-guardian")(c);
      const amanda = await c.h.adult(c.h.email("amanda"), { first: "Amanda", last: "Brooks" });
      const invite = await c.h.inviteStaff(c.s.ida, c.s.orgId, {
        name: "Amanda Brooks",
        email: amanda.email,
        roleKey: "team_mom",
        teamId: c.env.NAVY_ID as string,
      });
      await c.h.acceptAdminInvite(amanda, invite.token);
      await c.h.chatPost(amanda, c.env.NAVY_ID as string, "The water station is all set");
    },
  },
  "manage-015-01-coach-team": {
    seed: async (c) => seedOf(PLANS_011, "sched-011-us4-head-coach")(c),
  },
};
