import type { ChatEmoji, ChatPost } from "@sm/contracts";
import { chatTagLabel, postA11yLabel, textSegments, timeLabel } from "@sm/domain";
import { home } from "@sm/theme";
import { Fragment, type ReactNode, useMemo, useRef } from "react";
import { Linking, PanResponder, View } from "react-native";
import { AnswerBar, type SheetHost } from "@/features/home/AnswerBar";
import { Icon, makeStyles, Tappable, Text } from "@/ui";
import { EventCard, EventGone, useEnding } from "./EventCardView";
import { answerEvent, type CardEvent, cardSpoken, isFull } from "./eventCard";
import type { PostActions } from "./postActions";
import { QuoteBlock } from "./QuoteBlock";
import { ReactionChips } from "./ReactionChips";
import { RoleTag } from "./RoleTag";
import type { EventAnswer } from "./useEventAnswers";
import type { TeamKid } from "./useTeamKids";
import { COMPOSER, EVENT_CARD, MENU, ROOM } from "./wording";

const useStyles = makeStyles((t) => ({
  row: { paddingVertical: t.space.xs, gap: t.space.xs },
  // Your own messages sit on the right.
  own: {
    alignSelf: "flex-end" as const,
    alignItems: "flex-end" as const,
    maxWidth: "86%" as const,
  },
  /** A card takes a set width, whatever the text (036). */
  ownWide: { width: "86%" as const, alignItems: "stretch" as const },
  content: { gap: t.space.xs },
  contentOwn: { alignItems: "flex-end" as const },
  head: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    columnGap: t.space.sm,
    paddingHorizontal: t.space.xs,
  },
  name: { flexShrink: 1 },
  when: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    columnGap: t.space.sm,
    marginLeft: "auto" as const,
  },
  bubble: {
    alignSelf: "flex-start" as const,
    maxWidth: "100%" as const,
    borderRadius: home.radius.card,
    borderWidth: t.size.hairline,
    borderColor: home.color.cardLine,
    backgroundColor: t.color.surface,
    overflow: "hidden" as const,
  },
  bubbleOwn: {
    alignSelf: "flex-end" as const,
    borderColor: t.color.chosen,
    backgroundColor: t.color.chosen,
  },
  wide: { alignSelf: "stretch" as const },
  // 157: with the bar, the message's card is drawn in two parts, so the bar is outside what a screen reader reads as one.
  bubbleOpen: { borderBottomWidth: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  barBox: {
    alignSelf: "stretch" as const,
    borderWidth: t.size.hairline,
    borderTopWidth: 0,
    borderColor: home.color.cardLine,
    borderBottomLeftRadius: home.radius.card,
    borderBottomRightRadius: home.radius.card,
    backgroundColor: t.color.surface,
    overflow: "hidden" as const,
  },
  barBoxOwn: { borderColor: t.color.chosen },
  words: { gap: t.space.xs, paddingHorizontal: t.space.md, paddingVertical: t.space.sm },
  status: { flexDirection: "row" as const, alignItems: "center" as const, gap: t.space.xs },
}));

/** A swipe to the right by this much (and mostly horizontal) starts a reply (US2-1). */
const SWIPE_REPLY_DX = 64;

/** A post as the room draws it: the post, and whether it is still being sent (then `tag`: the event it was tagged with). */
export type PostView = {
  post: ChatPost;
  pending?: "sending" | "failed";
  tag?: CardEvent | null;
};

/**
 * One post (US1-4; the look of 118a): the sender's name, role tag and time over the words in a white card (the name and tag on the first
 * of a group only); your own on the right in pale blue, with only the time. The quote, highlighted mentions, tappable links, the event
 * card, the reaction chips, and for a pending post its "Sending…" / "Not sent. Tap to retry." state.
 * The labelled element (`chat-post-<id>`) reads "Name, tag, time: text"; a long press opens the menu, and every action of the menu and the
 * swipe is also an accessibility action (FR-031).
 */
export function PostRow({
  view,
  own,
  startsGroup,
  actions,
  readOnly,
  highlighted,
  today,
  kids,
  answers,
  sheetHost,
  postRef,
  removedRef,
  onMenu,
  onAction,
  inRoom,
  onJump,
  onEvent,
  onToggle,
  onWho,
  onRetry,
}: {
  view: PostView;
  /** The reader wrote it. */
  own: boolean;
  startsGroup: boolean;
  actions: PostActions;
  readOnly: boolean;
  highlighted: boolean;
  today: string;
  /** The reader's children on the team, for the event card's marks. */
  kids: readonly TeamKid[];
  /** 157: the answers behind the room's event cards, by event. */
  answers?: ReadonlyMap<string, EventAnswer> | undefined;
  /** 157: the room keeps the "Answer separately" sheet. */
  sheetHost?: SheetHost | undefined;
  postRef: (node: unknown) => void;
  removedRef: (node: unknown) => void;
  onMenu: () => void;
  /** `reply` and the others of the menu, as accessibility actions and for the swipe. */
  onAction: (name: "reply" | "react" | "edit" | "copy" | "remove" | "report") => void;
  /** A member of the room, not an admin reading it: a member's schedule access never ends before the room's. */
  inRoom: boolean;
  onJump: (postId: string) => void;
  /** Opens the post's event; absent when this reader has no page for it (036). */
  onEvent?: (() => void) | undefined;
  onToggle: (emoji: ChatEmoji, mine: boolean) => void;
  onWho: (emoji: ChatEmoji) => void;
  onRetry: () => void;
}) {
  const styles = useStyles();
  const { post, pending } = view;
  const segments = useMemo(
    () => (post.text === null ? [] : textSegments(post.text, post.mentions)),
    [post.text, post.mentions],
  );
  const links = segments.flatMap((s) => (s.kind === "link" ? [s.href] : []));
  const quote = post.quote;
  const event = useEnding<CardEvent>(post.event ?? view.tag ?? null);
  // Its event was deleted while the room is open: a line keeps the card's place for this visit (036 A2).
  const hadEvent = useRef(false);
  if (event) hadEvent.current = true;
  const cardHeight = useRef(0);
  const eventGone = !event && !post.removed && hadEvent.current;
  const goneText = inRoom ? EVENT_CARD.gone : EVENT_CARD.unavailable;
  const openEvent = post.event ? onEvent : undefined;
  // 157: no count or bar on a post still being sent, or on a cancelled or ended event.
  const live =
    pending === undefined && event && isFull(event) && !event.cancelled && !event.ended
      ? event
      : null;
  const answer = live ? answers?.get(live.id) : undefined;
  const going = answer?.going ?? 0;
  const bar =
    live && answer && answer.barPostId === post.id && answer.children.length > 0
      ? answerEvent(live, answer)
      : null;
  const replyRef = useRef(onAction);
  replyRef.current = onAction;
  const canReply = actions.reply && pending === undefined;
  const canReplyRef = useRef(canReply);
  canReplyRef.current = canReply;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          canReplyRef.current && g.dx > 12 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderRelease: (_e, g) => {
          if (canReplyRef.current && g.dx >= SWIPE_REPLY_DX) replyRef.current("reply");
        },
      }),
    [],
  );

  const accessibilityActions = [
    ...(pending === undefined && actions.reply ? [{ name: "reply", label: MENU.reply }] : []),
    ...(pending === undefined && actions.react ? [{ name: "react", label: MENU.react }] : []),
    ...(pending === undefined && actions.edit ? [{ name: "edit", label: MENU.edit }] : []),
    ...(pending === undefined && actions.copy ? [{ name: "copy", label: MENU.copy }] : []),
    ...(pending === undefined && actions.remove ? [{ name: "remove", label: MENU.remove }] : []),
    ...(pending === undefined && actions.report ? [{ name: "report", label: MENU.report }] : []),
    ...(quote && !quote.removed ? [{ name: "quote", label: "Go to quoted message" }] : []),
    ...(openEvent ? [{ name: "event", label: EVENT_CARD.open }] : []),
    ...links.map((href, i) => ({ name: `link:${i}`, label: `Open ${href}` })),
  ];
  const onA11yAction = (name: string) => {
    if (name === "quote" && quote) onJump(quote.postId);
    else if (name === "event") openEvent?.();
    else if (name.startsWith("link:")) {
      const href = links[Number(name.slice(5))];
      if (href) void Linking.openURL(href);
    } else onAction(name as Parameters<typeof onAction>[0]);
  };

  // A post still being sent has no time yet (its `localTime` is a placeholder): the label leaves the time out.
  const base =
    pending === undefined
      ? postA11yLabel(post)
      : `${post.sender.name}, ${chatTagLabel(post.sender)}: ${post.text ?? ""}`;
  const label = `${base}${quote ? `, reply to ${quote.senderName}` : ""}${
    event
      ? `, ${[cardSpoken(event, going), ...kids.map((k) => k.name)].join(", ")}`
      : eventGone
        ? `, ${goneText}`
        : ""
  }`;
  // A post still being sent has no time yet.
  const timeText =
    pending === undefined ? (
      <Text variant="caption" tone="muted" testID={`chat-time-${post.id}`}>
        {timeLabel(post.localTime)}
      </Text>
    ) : null;
  const editedText =
    post.edited && !post.removed ? (
      <Text variant="caption" tone="muted" testID={`chat-edited-${post.id}`}>
        {ROOM.edited}
      </Text>
    ) : null;
  // Over your own message and on the first of a group; under the card of a follow-up.
  const headed = own || startsGroup;
  const when =
    pending === undefined ? (
      <View style={headed ? styles.when : styles.head}>
        {editedText}
        {timeText}
      </View>
    ) : null;
  const wide = event !== null || eventGone;
  // The accent blue is too faint for words on your own message's pale blue.
  const blue = own ? ({ color: "onChosen" } as const) : ({ tone: "accent" } as const);

  let text: ReactNode;
  if (post.removed || post.text === null) {
    text = (
      <Text ref={removedRef} tone="muted" testID={`chat-removed-${post.id}`}>
        {ROOM.removed}
      </Text>
    );
  } else {
    text = (
      <Text testID={`chat-text-${post.id}`}>
        {segments.map((s, i) => {
          const key = `${i}-${s.kind}`;
          if (s.kind === "mention")
            return (
              <Text key={key} {...blue} strong testID={`chat-mention-${post.id}-${s.adultId}`}>
                {s.text}
              </Text>
            );
          if (s.kind === "link")
            return (
              <Text
                key={key}
                {...blue}
                underline
                accessibilityRole="link"
                testID={`chat-link-${post.id}`}
                onPress={() => void Linking.openURL(s.href)}
              >
                {s.text}
              </Text>
            );
          return <Fragment key={key}>{s.text}</Fragment>;
        })}
      </Text>
    );
  }

  return (
    <View style={styles.row} {...swipe.panHandlers}>
      <View style={own ? [styles.own, wide && styles.ownWide] : undefined}>
        <Tappable
          ref={postRef}
          label={label}
          testID={`chat-post-${post.id}`}
          highlighted={highlighted}
          {...(pending === undefined ? { onLongPress: onMenu } : null)}
          actions={accessibilityActions}
          onAction={onA11yAction}
        >
          <View style={[styles.content, own && styles.contentOwn]}>
            {own ? (
              when
            ) : startsGroup ? (
              <View style={styles.head}>
                <View style={styles.name}>
                  <Text variant="label" testID={`chat-sender-${post.id}`}>
                    {post.sender.name}
                  </Text>
                </View>
                <RoleTag sender={post.sender} testID={`chat-tag-${post.id}`} />
                {when}
              </View>
            ) : null}
            <View
              style={[
                styles.bubble,
                own && styles.bubbleOwn,
                wide && styles.wide,
                bar && styles.bubbleOpen,
              ]}
              testID={`chat-bubble-${post.id}`}
            >
              <View style={styles.words}>
                {quote ? (
                  <QuoteBlock postId={post.id} quote={quote} onPress={() => onJump(quote.postId)} />
                ) : null}
                {text}
              </View>
              {event ? (
                <EventCard
                  postId={post.id}
                  event={event}
                  today={today}
                  // With two children the bar shows their marks, so the card does not (as Schedule's row).
                  kids={bar && bar.children.length > 1 ? [] : kids}
                  going={going}
                  onPress={openEvent}
                  onLongPress={pending === undefined ? onMenu : undefined}
                  onHeight={(h) => {
                    cardHeight.current = h;
                  }}
                />
              ) : eventGone ? (
                <EventGone postId={post.id} text={goneText} height={cardHeight.current} />
              ) : null}
            </View>
          </View>
        </Tappable>
        {bar ? (
          <View style={[styles.barBox, own && styles.barBoxOwn]}>
            <AnswerBar
              key={bar.id}
              event={bar}
              slots={new Map(kids.map((k) => [k.id, k.colorSlot]))}
              host={sheetHost}
            />
          </View>
        ) : null}
        {headed ? null : when}
        {pending === undefined ? (
          <ReactionChips
            post={post}
            disabled={readOnly}
            end={own}
            onToggle={onToggle}
            onWho={onWho}
          />
        ) : null}
        {pending === "sending" ? (
          <Text variant="caption" tone="muted" testID={`chat-status-${post.id}`}>
            {COMPOSER.sending}
          </Text>
        ) : null}
        {pending === "failed" ? (
          <Tappable label={COMPOSER.notSent} testID={`chat-status-${post.id}`} onPress={onRetry}>
            <View style={styles.status}>
              <Icon name="changed" color="onStatusDanger" small />
              <Text variant="caption" strong color="onStatusDanger" importantForAccessibility="no">
                {COMPOSER.notSent}
              </Text>
            </View>
          </Tappable>
        ) : null}
      </View>
    </View>
  );
}
