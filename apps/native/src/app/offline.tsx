import { errorMessage } from "@streaming/domain";
import { StyleSheet, View } from "react-native";
import { useSession } from "@/session/session";
import { Button } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { spacing } from "@/ui/theme";
import { Wordmark } from "@/ui/Wordmark";

/** Saved session but no connection at launch: keep the session and offer to retry. */
export default function Offline() {
  const { retry } = useSession();
  return (
    <Screen center>
      <View style={styles.content}>
        <Wordmark />
        <Text variant="title" accessibilityRole="header">
          {errorMessage("NETWORK")}
        </Text>
        <Button label="Reintentar" onPress={retry} preferredFocus />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing[6], alignItems: "flex-start" },
});
