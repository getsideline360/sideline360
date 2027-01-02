import type { LinkChild } from "@sm/contracts";
import { divisionSummary } from "@sm/domain";
import { View } from "react-native";
import { FeeNote, SignUpFeeCard } from "@/features/fees/SignUpFeeCard";
import { JOIN } from "@/features/waitlist/wording";
import { Button, Card, ChildMark, Heading, makeStyles, Row, Text } from "@/ui";
import type { OpenPage } from "./signUpAnswers";
import { SIGN_UP } from "./wording";

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.sm },
  // The button drops under the name when large text leaves the name too little room.
  child: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    gap: t.space.md,
  },
  who: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.size.avatar * 2.5,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: t.space.md,
  },
  name: { flex: 1 },
}));

/** "Leo Ortega" (the child's own names; a preferred name is not the org's to see). */
export const fullName = (c: LinkChild): string => `${c.firstName} ${c.lastName}`;

/** 050: sign-ups have closed; what can still be done from this page. */
export function closedNote(page: OpenPage): string {
  const can = [
    page.children.some((c) => c.waitlist?.offerUntil) ? JOIN.closedCanFinish : null,
    page.waitlistOpen ? JOIN.closedCanJoin : null,
  ].filter(Boolean);
  return [JOIN.closed, ...(can.length > 0 ? can : [JOIN.closedNothing])].join(" ");
}

/**
 * The top of the Program page (037, 120a): my children, each with Register, or already registered. Until one is chosen, also the
 * season's fee and its divisions.
 */
export function SignUpSeason({
  page,
  slots,
  chosenId,
  onRegister,
  onAddChild,
}: {
  page: OpenPage;
  slots: ReadonlyMap<string, number>;
  chosenId: string | null;
  onRegister: (c: LinkChild) => void;
  onAddChild: () => void;
}) {
  const styles = useStyles();
  const { season } = page;
  return (
    <>
      {chosenId !== null ? null : page.fee === null ? (
        <FeeNote>
          <Text tone="muted" testID="signup-fees">
            {SIGN_UP.fees(page.orgName)}
          </Text>
        </FeeNote>
      ) : (
        <SignUpFeeCard fee={page.fee} orgName={page.orgName} />
      )}
      <View style={styles.section}>
        <Heading level="heading" testID="signup-children-heading">
          {SIGN_UP.children}
        </Heading>
        {page.children.length === 0 ? (
          <>
            <Text tone="muted" testID="signup-no-children">
              {SIGN_UP.noChildren}
            </Text>
            <Button large label={SIGN_UP.addChild} testID="signup-add-child" onPress={onAddChild} />
          </>
        ) : (
          page.children.map((c) => {
            const slot = slots.get(c.id);
            const line = c.waitlist;
            const offered = line?.offerUntil ?? null;
            // After sign-ups close, only an offer can be finished, and only a new child can join a line.
            const canGoOn =
              c.id !== chosenId &&
              !c.registration &&
              (!page.signUpsClosed || offered !== null || (page.waitlistOpen && !line));
            return (
              <Card key={c.id} testID="signup-child-row">
                <View style={styles.child}>
                  <View style={styles.who}>
                    {slot === undefined ? null : <ChildMark name={c.firstName} colorSlot={slot} />}
                    <View style={styles.name}>
                      <Text variant="label">{fullName(c)}</Text>
                      {c.registration ? (
                        <Text tone="muted" testID={`signup-registered-${c.id}`}>
                          {SIGN_UP.already(c.registration.divisionName)}
                        </Text>
                      ) : null}
                      {line && !c.registration ? (
                        <Text tone="muted" testID={`signup-waiting-${c.id}`}>
                          {line.offerUntil
                            ? JOIN.offered(line.divisionName, line.offerUntil)
                            : JOIN.inLine(line.divisionName, line.position)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {!canGoOn ? null : (
                    <Button
                      label={
                        offered ? JOIN.finish : page.signUpsClosed ? JOIN.card : SIGN_UP.register
                      }
                      accessibilityHint={fullName(c)}
                      testID={`signup-register-${c.id}`}
                      onPress={() => onRegister(c)}
                    />
                  )}
                </View>
              </Card>
            );
          })
        )}
      </View>
      {chosenId !== null ? null : (
        <Card>
          <Heading level="heading">{SIGN_UP.divisions}</Heading>
          <Text tone="muted" testID="signup-asof">
            {SIGN_UP.asOf(season.ageAsOf)}
          </Text>
          {page.divisions.map((d) => (
            <Row
              key={d.id}
              testID="signup-division-row"
              title={d.name}
              subtitle={divisionSummary(d, season.ageAsOf)}
            />
          ))}
        </Card>
      )}
    </>
  );
}
