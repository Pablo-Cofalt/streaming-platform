import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { StyleSheet, TVFocusGuideView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Focusable } from "@/ui/Focusable";
import { Text } from "@/ui/Text";
import { colors, spacing, useTheme } from "@/ui/theme";
import { Wordmark } from "@/ui/Wordmark";

const sections = [
  { name: "index", href: "/", label: "Inicio" },
  { name: "search", href: "/search", label: "Buscar" },
  { name: "profile", href: "/profile", label: "Perfil" },
] as const;

/**
 * Main sections. TV: sidebar on the left (reached by pressing left). Tablet: a narrow
 * rail. Phone: tabs at the bottom. Sections stay mounted, so going back keeps the
 * scroll position and nothing is fetched again.
 */
export default function MainLayout() {
  const { layout, tv, sideNav, screenPadding } = useTheme();
  const insets = useSafeAreaInsets();
  const side = layout.navigation === "sidebar" || layout.navigation === "rail";

  // The visible navigation. On TV a focus guide covers the whole sidebar, so pressing
  // left from anywhere on the screen lands on it, on the current section.
  const nav = (
    <TVFocusGuideView
      autoFocus
      style={
        side
          ? [
              styles.side,
              { width: sideNav, paddingTop: Math.max(insets.top, screenPadding.y) },
              tv && { paddingLeft: screenPadding.x - spacing[2] },
            ]
          : [styles.bottom, { paddingBottom: insets.bottom }]
      }
    >
      {tv && (
        <View style={styles.brand}>
          <Wordmark size={20} />
        </View>
      )}
      {sections.map((s) => (
        <TabTrigger key={s.name} name={s.name} asChild>
          <NavItem label={s.label} side={side} />
        </TabTrigger>
      ))}
    </TVFocusGuideView>
  );

  return (
    <Tabs style={styles.root}>
      {/* Declares the sections; the navigation above draws them. */}
      <TabList style={styles.hidden}>
        {sections.map((s) => (
          <TabTrigger key={s.name} name={s.name} href={s.href} />
        ))}
      </TabList>
      <View style={[styles.root, side && styles.row]}>
        {side && nav}
        <TabSlot style={styles.slot} />
        {!side && nav}
      </View>
    </Tabs>
  );
}

/** TabTrigger passes isFocused (the current section) and onPress to its child. */
function NavItem({
  label,
  side,
  isFocused,
  onPress,
}: TabTriggerSlotProps & { label: string; side: boolean }) {
  return (
    <View style={!side && styles.bottomItem}>
      <Focusable
        onPress={() => onPress?.(undefined as never)}
        accessibilityRole="link"
        accessibilityLabel={label}
        style={[styles.item, side ? styles.sideItem : styles.bottomTarget]}
      >
        <Text
          variant={side ? "body" : "small"}
          tone={isFocused ? "primary" : "muted"}
          style={isFocused && styles.active}
        >
          {label}
        </Text>
      </Focusable>
    </View>
  );
}

const styles = StyleSheet.create({
  // No background here: the stack screen paints it once (overdraw costs frames on TV).
  root: { flex: 1 },
  row: { flexDirection: "row" },
  slot: { flex: 1 },
  hidden: { display: "none" },
  side: { backgroundColor: colors.card, gap: spacing[1] },
  brand: { paddingHorizontal: spacing[2], paddingBottom: spacing[6] },
  bottom: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  item: { minHeight: 48, justifyContent: "center" },
  sideItem: { paddingHorizontal: spacing[2] },
  bottomItem: { flex: 1 },
  bottomTarget: { alignItems: "center" },
  active: { fontWeight: "700" },
});
