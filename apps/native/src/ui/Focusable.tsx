import { tvFocus } from "@streaming/ui-tokens";
import { type ReactNode, type Ref, useState } from "react";
import {
  Animated,
  type HostInstance,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { isTV } from "../device/device";
import { radius } from "./theme";

interface Props {
  onPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  /** Focused first when the screen opens (TV). */
  preferredFocus?: boolean;
  /** Grow when focused, like posters and avatars. */
  grow?: boolean;
  /** Take the remaining space in a row (e.g. a text field next to a button). */
  fill?: boolean;
  ringRadius?: number;
  accessibilityLabel?: string;
  accessibilityRole?: "button" | "link";
  testID?: string;
  /** TV: focus arrived or left. Called without re-rendering, e.g. to prefetch. */
  onFocus?: () => void;
  onBlur?: () => void;
  /** The pressable view; on TV it has `requestTVFocus()`. */
  ref?: Ref<HostInstance>;
}

/**
 * A pressable element. On TV the focused one gets a gold ring and grows slightly;
 * both animate on the native driver and focus changes don't re-render React, so
 * moving with the remote stays smooth on low-end TVs. On touch screens it dims
 * while pressed.
 */
export function Focusable({
  onPress,
  children,
  style,
  disabled,
  preferredFocus,
  grow = false,
  fill = false,
  ringRadius = radius.md,
  accessibilityLabel,
  accessibilityRole = "button",
  testID,
  onFocus,
  onBlur,
  ref,
}: Props) {
  // Created once; animated natively, never read during render.
  const [focus] = useState(() => new Animated.Value(0));
  const [scale] = useState(() =>
    focus.interpolate({ inputRange: [0, 1], outputRange: [1, tvFocus.scale] }),
  );

  const animate = (to: number) =>
    Animated.timing(focus, {
      toValue: to,
      duration: tvFocus.durationMs,
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hasTVPreferredFocus={preferredFocus}
      ref={ref}
      onFocus={
        isTV
          ? () => {
              animate(1);
              onFocus?.();
            }
          : undefined
      }
      onBlur={
        isTV
          ? () => {
              animate(0);
              onBlur?.();
            }
          : undefined
      }
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [
        fill && styles.fill,
        !isTV && pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Animated.View style={[style, grow && { transform: [{ scale }] }]}>
        {children}
        {isTV && (
          <Animated.View
            pointerEvents="none"
            style={[styles.ring, { borderRadius: ringRadius + tvFocus.ringWidth, opacity: focus }]}
          />
        )}
      </Animated.View>
    </Pressable>
  );
}

const offset = -tvFocus.ringWidth * 2;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  ring: {
    position: "absolute",
    top: offset,
    left: offset,
    right: offset,
    bottom: offset,
    borderWidth: tvFocus.ringWidth,
    borderColor: tvFocus.ringColor,
  },
});
