import type { TitleCard } from "@streaming/api-client";
import { colors } from "@streaming/ui-tokens";
import { StyleSheet, View } from "react-native";
import { titleFacts } from "../catalog/format";
import { Artwork } from "./Artwork";
import { Button } from "./Button";
import { Text } from "./Text";
import { spacing, useTheme } from "./theme";

const shade = colors.background;

/**
 * Featured title at the top of the home. TV and tablet: text on the left, artwork on
 * the right (a backdrop fills the width, a poster stands at the side). Phone: a 4:5
 * card with the text over the bottom of the artwork.
 */
export function Hero({
  title,
  synopsis,
  onPlay,
  onInfo,
  preferredFocus,
}: {
  title: TitleCard;
  /** Arrives with the title's detail; space is kept so nothing jumps when it does. */
  synopsis: string | undefined;
  onPlay: () => void;
  onInfo: () => void;
  /** TV: focus "Reproducir". */
  preferredFocus?: boolean;
}) {
  const { formFactor, tv, type, heroHeight, contentWidth, screenPadding } = useTheme();
  const facts = titleFacts(title);
  const text = (
    <>
      <Text variant="caption" tone="primary">
        Destacado
      </Text>
      <Text
        variant="hero"
        numberOfLines={2}
        accessibilityRole="header"
        // The hero size fills half a TV screen on two lines; the hero is one part of it.
        style={
          tv && { fontSize: Math.round(type.hero * 0.7), lineHeight: Math.round(type.hero * 0.75) }
        }
      >
        {title.name}
      </Text>
      <Text variant="small" tone="muted">
        {facts}
      </Text>
      {formFactor !== "mobile" && (
        <Text numberOfLines={2} style={styles.synopsis}>
          {synopsis ?? " "}
        </Text>
      )}
      <View style={styles.actions}>
        <Button label="Reproducir" onPress={onPlay} preferredFocus={preferredFocus} />
        <Button label="Más info" variant="secondary" onPress={onInfo} />
      </View>
    </>
  );

  if (formFactor === "mobile") {
    const width = contentWidth - screenPadding.x * 2;
    return (
      <View style={{ marginHorizontal: screenPadding.x }}>
        <Artwork
          id={title.id}
          name={title.name}
          url={title.posterUrl ?? title.backdropUrl}
          showName={false}
          style={{ width, height: heroHeight }}
        />
        <View
          style={[
            styles.mobileText,
            { backgroundImage: `linear-gradient(to bottom, transparent, ${shade} 55%)` },
          ]}
        >
          {text}
        </View>
      </View>
    );
  }

  const backdrop = !!title.backdropUrl;
  const posterWidth = Math.round((heroHeight * 2) / 3);
  return (
    <View style={{ height: heroHeight, width: contentWidth }}>
      <Artwork
        id={title.id}
        name={title.name}
        url={backdrop ? title.backdropUrl : title.posterUrl}
        showName={false}
        style={
          backdrop
            ? StyleSheet.absoluteFill
            : [styles.sidePoster, { width: posterWidth, right: screenPadding.x }]
        }
      />
      {backdrop && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundImage: `linear-gradient(to right, ${shade} 30%, transparent 75%), linear-gradient(to top, ${shade}, transparent 40%)`,
            },
          ]}
        />
      )}
      <View
        style={[
          styles.sideText,
          {
            paddingLeft: screenPadding.x,
            maxWidth: contentWidth - posterWidth - screenPadding.x * 2 - spacing[8],
          },
        ]}
      >
        {text}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: spacing[3], marginTop: spacing[3] },
  synopsis: { marginTop: spacing[1] },
  mobileText: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing[4],
    paddingTop: spacing[16],
    gap: spacing[1],
  },
  sidePoster: { position: "absolute", top: 0, bottom: 0 },
  sideText: { flex: 1, justifyContent: "flex-end", gap: spacing[1], paddingBottom: spacing[2] },
});
