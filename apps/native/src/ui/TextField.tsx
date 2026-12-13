import { fonts, tvFocus } from "@streaming/ui-tokens";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import {
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from "react-native";
import { isTV } from "../device/device";
import { Focusable } from "./Focusable";
import { Text } from "./Text";
import { colors, radius, spacing, useTheme } from "./theme";

type Props = Omit<TextInputProps, "style" | "hasTVPreferredFocus"> & {
  label: string;
  /** Shown under the field in red; also announced by screen readers. */
  error?: string | null;
  /** Shown under the field when there is no error. */
  hint?: string;
  /** Adds a "Mostrar" / "Ocultar" toggle for passwords. */
  password?: boolean;
  /** TV: focused when the screen opens. */
  preferredFocus?: boolean;
};

/** Moves the cursor (and the keyboard) to this field. */
export interface TextFieldHandle {
  focus(): void;
}

/**
 * Text field. On touch screens it is a normal input. On TV it is a focusable box:
 * Android TV can only give initial focus to plain views, and the on-screen keyboard
 * covers the screen, so OK opens the keyboard and focus comes back to the box after.
 */
export const TextField = forwardRef<TextFieldHandle, Props>(function TextField(
  { label, error, hint, password, preferredFocus, onFocus, onBlur, onSubmitEditing, ...input },
  ref,
) {
  const { type, controlHeight } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  // TV: the input exists only while typing; `returned` refocuses the box afterwards.
  const [editing, setEditing] = useState(false);
  const [returned, setReturned] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);

  useImperativeHandle(ref, () => ({
    focus: () => (isTV ? setEditing(true) : inputRef.current?.focus()),
  }));

  const borderColor = error ? colors.destructive : focused ? colors.ring : colors.input;
  const masked = password && !revealed;
  const boxStyle = [
    styles.input,
    {
      height: controlHeight,
      borderColor,
      borderWidth: focused ? tvFocus.ringWidth - 1 : 1,
    },
  ];

  const field =
    isTV && !editing ? (
      <Focusable
        onPress={() => setEditing(true)}
        fill
        preferredFocus={preferredFocus || returned}
        accessibilityLabel={label}
        style={[boxStyle, { borderColor: error ? colors.destructive : colors.input }]}
      >
        <Text numberOfLines={1} tone={input.value ? "default" : "muted"}>
          {input.value ? (masked ? "•".repeat(input.value.length) : input.value) : " "}
        </Text>
      </Focusable>
    ) : (
      <TextInput
        ref={inputRef}
        {...input}
        autoFocus={isTV}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        secureTextEntry={masked}
        autoCorrect={false}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          if (isTV) {
            setEditing(false);
            setReturned(true);
          }
          onBlur?.(e);
        }}
        onSubmitEditing={(e) => {
          if (isTV) setReturned(false); // the next field takes focus
          onSubmitEditing?.(e);
        }}
        style={[boxStyle, styles.flex, { fontSize: type.body }]}
      />
    );

  return (
    <View style={styles.field}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <View style={styles.row}>
        {field}
        {password && (
          <Focusable
            onPress={() => setRevealed((r) => !r)}
            accessibilityLabel={revealed ? "Ocultar contraseña" : "Mostrar contraseña"}
            style={[styles.toggle, { height: controlHeight }]}
          >
            <Text variant="small" tone="primary">
              {revealed ? "Ocultar" : "Mostrar"}
            </Text>
          </Focusable>
        )}
      </View>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: spacing[2] },
  row: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  flex: { flex: 1 },
  input: {
    backgroundColor: colors.card,
    color: colors.foreground,
    borderRadius: radius.md,
    paddingHorizontal: spacing[4],
    fontFamily: fonts.body.family,
    justifyContent: "center",
  },
  toggle: { justifyContent: "center", paddingHorizontal: spacing[3] },
});
