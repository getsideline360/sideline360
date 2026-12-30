import { dayLabel } from "@sm/domain";
import { Heading, Text } from "@/ui";
import { SCHEDULE_VIEW } from "./wording";

/** A day over its events, in List and in Month: "Today Sat, Oct 17", "Tue, Oct 20". */
export function DayHeading({
  date,
  today,
  testID,
}: {
  date: string;
  today: string;
  testID?: string;
}) {
  const day = dayLabel(date);
  if (date !== today)
    return (
      <Heading level="heading" caps testID={testID}>
        {day}
      </Heading>
    );
  return (
    <Heading
      level="heading"
      caps
      accessibilityLabel={`${SCHEDULE_VIEW.today}, ${day}`}
      testID={testID}
    >
      <Text variant="heading" caps color="onStatusInfo">
        {SCHEDULE_VIEW.today}
      </Text>
      {` ${day}`}
    </Heading>
  );
}
