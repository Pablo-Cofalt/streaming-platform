import { StyleSheet, View } from "react-native";
import { useSession } from "@/session/session";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Focusable } from "@/ui/Focusable";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing, useTheme } from "@/ui/theme";

/** "¿Quién está mirando?" */
export default function Profiles() {
  const session = useSession();
  const { tv, formFactor } = useTheme();
  if (session.status !== "signed-in") return null;

  const size = tv ? 140 : formFactor === "tablet" ? 120 : 96;

  return (
    <Screen center>
      <View style={styles.content}>
        <Text variant={tv ? "hero" : "title"} accessibilityRole="header" style={styles.center}>
          ¿Quién está mirando?
        </Text>
        <View style={[styles.grid, { gap: tv ? spacing[10] : spacing[6] }]}>
          {session.profiles.map((profile, index) => (
            <Focusable
              key={profile.id}
              onPress={() => session.selectProfile(profile)}
              preferredFocus={index === 0}
              grow
              accessibilityLabel={`${profile.name}${profile.isKids ? ", perfil para chicos" : ""}`}
              style={[styles.profile, { width: size }]}
            >
              <Avatar id={profile.id} name={profile.name} size={size} />
              <Text numberOfLines={1} style={styles.center}>
                {profile.name}
              </Text>
              {profile.isKids && (
                <Text variant="caption" tone="primary">
                  Chicos
                </Text>
              )}
            </Focusable>
          ))}
        </View>
        <View style={styles.center}>
          <Button label="Cerrar sesión" variant="ghost" onPress={() => void session.signOut()} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing[10], alignItems: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  profile: { alignItems: "center", gap: spacing[2] },
  center: { textAlign: "center", alignSelf: "center" },
});
