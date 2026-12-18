import { placeholderGradients } from "@streaming/ui-tokens";
import { Image } from "expo-image";
import { useState } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { placeholderIndex } from "../catalog/format";
import { isTV } from "../device/device";
import { Text } from "./Text";
import { radius, spacing } from "./theme";

/**
 * Image hosts may refuse anonymous clients: Wikimedia, which serves the dev sample
 * posters, answers 403 to the default Android user agent.
 */
const imageHeaders = { "User-Agent": "Mira/0.1 (Android; streaming app)" };

/**
 * Poster or backdrop. Until the image is shown, a gradient with the title's name stands
 * in, so a slow or missing image never shows a black box; once it is, the placeholder
 * goes, so a low-end TV doesn't paint it under every poster on every frame. Images are
 * cached in memory and on disk and decoded at the size shown, which keeps memory low.
 */
export function Artwork({
  id,
  name,
  url,
  style,
  showName = true,
}: {
  id: string;
  name: string;
  url: string | null;
  style?: StyleProp<ViewStyle>;
  /** Write the name on the placeholder (posters); off for decorative backgrounds. */
  showName?: boolean;
}) {
  const [from, to] = placeholderGradients[placeholderIndex(id, placeholderGradients.length)]!;
  // Keyed by URL: a recycled poster showing another title starts with its placeholder.
  const [shown, setShown] = useState<string | null>(null);
  const loaded = !!url && shown === url;
  return (
    <View
      style={[
        styles.frame,
        !loaded && { backgroundImage: `linear-gradient(160deg, ${from}, ${to})` },
        style,
      ]}
    >
      {showName && !loaded && (
        <Text variant="small" numberOfLines={3} style={styles.name}>
          {name}
        </Text>
      )}
      {url && (
        <Image
          source={{ uri: url, headers: imageHeaders }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={id}
          // Fading in costs frames on low-end TVs while scrolling a row.
          transition={isTV ? 0 : 150}
          accessible={false}
          onDisplay={() => setShown(url)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.md, overflow: "hidden", justifyContent: "flex-end" },
  name: { padding: spacing[2] },
});
