import { useFocusEffect, useRouter } from "expo-router";
import { type ComponentRef, type ReactNode, type Ref, useCallback, useEffect, useRef } from "react";
import { Animated, BackHandler, Easing, type ScrollView, useWindowDimensions } from "react-native";
import { useReduceMotion } from "./accessibilitySettings";
import { noteRouteSheet } from "./routeSheetOpen";
import { Dim, SheetFrame, useSheetDrag } from "./Sheet";
import { once } from "./sheetDrag";

const ENTER_MS = 260;
const EXIT_MS = 200;
const FADE_MS = 150;

export type RouteSheetProps = {
  /** On the full-screen overlay, as `Sheet`'s. */
  testID: string;
  children: ReactNode;
  tone?: "surface" | "page";
  /** Stays in view under the content; `close` leaves as the Close button does. */
  footer?: (close: () => void) => ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  /** False keeps the sheet open (a request is on its way): Close, the dimmed area, a drag and Android back do nothing. Default true. */
  canClose?: boolean;
  /** Called once when the sheet starts to leave by its own controls, before the route is popped. */
  onClosing?: () => void;
};

/**
 * `Sheet`'s look as a screen of the navigation stack (030): the route is `presentation: "transparentModal"`, `animation: "none"`, no
 * header, so the screen under it stays visible and the sheet animates itself (slides up; with Reduce Motion it fades). Close, the dimmed
 * area, a drag down and Android back all play the exit, then `router.back()`, so the stack is as it was before it opened. The
 * navigator's own Android back would pop it with no exit, so back is taken here while the sheet has focus.
 */
export function RouteSheet({
  testID,
  children,
  tone = "surface",
  footer,
  scrollRef,
  canClose = true,
  onClosing,
}: RouteSheetProps) {
  const router = useRouter();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const fade = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const held = useRef(false);
  held.current = !canClose;
  // A drag is ignored while the sheet is leaving or held open.
  const noDrag = useRef({
    get current() {
      return closing.current || held.current;
    },
  }).current;
  const onClosingRef = useRef(onClosing);
  onClosingRef.current = onClosing;
  const alive = useRef(true);
  const motion = useRef(reduceMotion);
  motion.current = reduceMotion;
  // A sheet that opens with Reduce Motion on never starts below the screen.
  const { dy, panHandlers } = useSheetDrag(() => close(), reduceMotion ? "rest" : "below", noDrag);
  // However the exit animation ends (a drag can interrupt it), the route is popped, once.
  const goBack = useRef<() => void>(once(() => router.back()));

  function close() {
    if (closing.current || held.current) return;
    closing.current = true;
    onClosingRef.current?.();
    const done = () => {
      if (alive.current) goBack.current();
    };
    if (motion.current)
      Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(done);
    else
      Animated.parallel([
        Animated.timing(dy, {
          toValue: height,
          duration: EXIT_MS,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fade, { toValue: 0, duration: EXIT_MS, useNativeDriver: true }),
      ]).start(done);
  }

  useEffect(() => {
    alive.current = true;
    if (motion.current)
      Animated.timing(fade, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();
    else
      Animated.parallel([
        Animated.timing(dy, {
          toValue: 0,
          duration: ENTER_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fade, { toValue: 1, duration: ENTER_MS, useNativeDriver: true }),
      ]).start();
    return () => {
      alive.current = false;
    };
  }, [dy, fade]);

  const closeRef = useRef(close);
  closeRef.current = close;
  useFocusEffect(
    useCallback(() => {
      // Only a focused sheet hides the tab bar: not under a room pushed over it, nor in another tab's stack.
      const forget = noteRouteSheet();
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        closeRef.current();
        return true;
      });
      return () => {
        sub.remove();
        forget();
      };
    }, []),
  );

  return (
    <SheetFrame
      testID={testID}
      onClose={close}
      tone={tone}
      dy={dy}
      panHandlers={panHandlers}
      backdrop={<Dim opacity={fade} />}
      scrollRef={scrollRef}
      {...(footer ? { footer: footer(close) } : null)}
      {...(reduceMotion ? { panelOpacity: fade } : null)}
    >
      {children}
    </SheetFrame>
  );
}
