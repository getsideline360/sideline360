import { type Relationship, relationshipOptions } from "@sm/domain";
import { useWindowDimensions, View } from "react-native";
import { makeStyles, RadioGroup, RadioOption } from "@/ui";

/**
 * Two columns need this much width at normal text size; the room shrinks as the text grows. A 320-wide phone has
 * it only at normal size, a 390-wide one up to about 1.2x. Below it "Grandparent" would break mid-word.
 */
const TWO_COLUMNS_FROM_WIDTH = 320;

const useStyles = makeStyles(() => ({
  half: { width: "50%" as const },
  whole: { width: "100%" as const },
}));

/**
 * How someone is related to the child, as one white card of radios (119a): two columns, one at large text.
 * Test ids `relationship-<value>`. `onChange` gets the tapped value, also when it is already the chosen one.
 */
export function RelationshipPicker({
  label,
  value,
  onChange,
}: {
  /** The group's accessible name. */
  label: string;
  value: Relationship | null;
  onChange: (tapped: Relationship) => void;
}) {
  const styles = useStyles();
  const { fontScale, width } = useWindowDimensions();
  const cell = width / fontScale >= TWO_COLUMNS_FROM_WIDTH ? styles.half : styles.whole;
  return (
    <RadioGroup label={label} card>
      {relationshipOptions().map((option) => (
        <View key={option.value} style={cell}>
          <RadioOption
            testID={`relationship-${option.value}`}
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        </View>
      ))}
    </RadioGroup>
  );
}
