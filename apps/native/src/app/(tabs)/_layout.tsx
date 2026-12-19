import { useFocusEffect, usePathname, useRouter } from "expo-router";
import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import { type Ref, useCallback, useRef, useState } from "react";
import { BackHandler, type HostInstance, StyleSheet, TVFocusGuideView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { backAction } from "@/navigation/back";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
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
  const pathname = usePathname();
  const router = useRouter();
  const homeItem = useRef<HostInstance>(null);
  const navFocused = useRef(false);
  const [askExit, setAskExit] = useState(false);
  const focusHome = useCallback(
    () => (homeItem.current as { requestTVFocus?: () => void } | null)?.requestTVFocus?.(),
    [],
  );

  // Back: from Buscar or Perfil, to Inicio. On the TV home, first to the sidebar, then
  // "¿Salir de Mirá?", so a stray press doesn't close the app. Only while these sections
  // are in front: a title opened on top handles Back itself.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        const pressedOnNav = navFocused.current;
        switch (backAction({ pathname, tv, navFocused: pressedOnNav })) {
          case "go-home":
            router.navigate("/");
            // From the sidebar, focus follows to Inicio instead of staying on Perfil.
            if (tv && pressedOnNav) requestAnimationFrame(focusHome);
            return true;
          case "focus-nav":
            focusHome();
            return true;
          case "confirm-exit":
            setAskExit(true);
            return true;
          case "system":
            return false;
        }
      });
      return () => sub.remove();
    }, [focusHome, pathname, router, tv]),
  );
  const onNavFocus = useCallback((focused: boolean) => {
    navFocused.current = focused;
  }, []);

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
          <NavItem
            label={s.label}
            side={side}
            onNavFocus={onNavFocus}
            focusRef={s.name === "index" ? homeItem : undefined}
          />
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
      <ConfirmDialog
        visible={askExit}
        title="¿Salir de Mirá?"
        confirmLabel="Salir"
        onConfirm={() => BackHandler.exitApp()}
        onCancel={() => {
          setAskExit(false);
          requestAnimationFrame(focusHome);
        }}
      />
    </Tabs>
  );
}

/** TabTrigger passes isFocused (the current section) and onPress to its child. */
function NavItem({
  label,
  side,
  isFocused,
  onPress,
  onNavFocus,
  focusRef,
}: TabTriggerSlotProps & {
  label: string;
  side: boolean;
  onNavFocus: (focused: boolean) => void;
  focusRef?: Ref<HostInstance>;
}) {
  return (
    <View style={!side && styles.bottomItem}>
      <Focusable
        onPress={() => onPress?.(undefined as never)}
        onFocus={() => onNavFocus(true)}
        onBlur={() => onNavFocus(false)}
        ref={focusRef}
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
