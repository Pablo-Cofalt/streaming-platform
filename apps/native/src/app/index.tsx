import { StyleSheet, View } from "react-native";
import { useSession } from "@/session/session";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";
import { Wordmark } from "@/ui/Wordmark";

/** Placeholder home until the catalog arrives (#20). */
export default function Home() {
  const session = useSession();
  if (session.status !== "signed-in" || !session.profile) return null;
  const several = session.profiles.length > 1;

  return (
    <Screen center>
      <View style={styles.content}>
        <Wordmark />
        <Text variant="hero" accessibilityRole="header">
          Hola, {session.profile.name}
        </Text>
        <Text tone="muted">Pronto vas a ver acá películas, series y TV en vivo.</Text>
        <View style={styles.actions}>
          {several && (
            <Button label="Cambiar perfil" onPress={session.switchProfile} preferredFocus />
          )}
          <Button
            label="Cerrar sesión"
            variant="secondary"
            onPress={() => void session.signOut()}
            preferredFocus={!several}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing[4], alignItems: "flex-start" },
  actions: { flexDirection: "row", gap: spacing[4], marginTop: spacing[4] },
});
