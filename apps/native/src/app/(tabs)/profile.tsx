import { StyleSheet, View } from "react-native";
import { useSession } from "@/session/session";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing, useTheme } from "@/ui/theme";

/** Who is watching, and the way out: change profile or sign out. */
export default function ProfileSection() {
  const session = useSession();
  const { tv } = useTheme();
  if (session.status !== "signed-in" || !session.profile) return null;
  const { profile } = session;
  const several = session.profiles.length > 1;

  return (
    <Screen>
      <View style={styles.content}>
        <View style={styles.who}>
          <Avatar id={profile.id} name={profile.name} size={tv ? 96 : 72} />
          <View style={styles.names}>
            <Text variant="title" accessibilityRole="header">
              {profile.name}
            </Text>
            <Text variant="small" tone="muted">
              {profile.isKids ? "Perfil para chicos: solo contenido ATP" : session.account.email}
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          {several && <Button label="Cambiar perfil" onPress={session.switchProfile} />}
          <Button
            label="Cerrar sesión"
            variant="secondary"
            onPress={() => void session.signOut()}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing[8] },
  who: { flexDirection: "row", alignItems: "center", gap: spacing[4] },
  names: { gap: spacing[1], flexShrink: 1 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing[4] },
});
