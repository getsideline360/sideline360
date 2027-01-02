import { Stack } from "expo-router";
import { useBackToHome } from "@/features/home/BackToHome";
import { ACCOUNT_ORIGIN_KEY } from "@/features/notices/origin";
import { navyHeaderOptions, useStackScreenOptions } from "@/ui";

/** Link-opened routes get the Account page underneath, so Back works. */
export const unstable_settings = { initialRouteName: "index" };

/**
 * Account's own stack, nested in Home's (015): opened from Home's avatar, so its first page has a Back that returns to Home; Edit my profile opens over it.
 */
export default function AccountLayout() {
  const back = useBackToHome(ACCOUNT_ORIGIN_KEY);
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      {/* The page draws its own "Account" heading: the header carries Back only. */}
      <Stack.Screen name="index" options={{ title: "", ...navyHeaderOptions, ...back }} />
      {/* 234: opened from Family, Edit my profile is alone in this stack and needs the same Back. */}
      <Stack.Screen
        name="edit"
        options={({ navigation }) => (navigation.getState().routes.length <= 1 ? back : {})}
      />
    </Stack>
  );
}
