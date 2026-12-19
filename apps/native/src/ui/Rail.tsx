import type { Rail as RailData, TitleCard } from "@streaming/api-client";
import { FlashList } from "@shopify/flash-list";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Poster } from "./Poster";
import { Text } from "./Text";
import { spacing, useTheme } from "./theme";

/** Room around posters for the TV focus ring and the 4% grow, so neither is clipped. */
export const FOCUS_ROOM = spacing[3];

/** A home row: its name and a horizontal list of posters, drawn only as they scroll in. */
export const Rail = memo(function Rail({
  rail,
  onOpen,
  onFocusTitle,
}: {
  rail: RailData;
  onOpen: (title: TitleCard) => void;
  onFocusTitle?: (title: TitleCard) => void;
}) {
  const { poster, gap, screenPadding } = useTheme();
  return (
    <View style={styles.rail}>
      <Text variant="title" accessibilityRole="header" style={{ marginLeft: screenPadding.x }}>
        {rail.name}
      </Text>
      <FlashList
        horizontal
        data={rail.titles}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => (
          <Poster
            title={item}
            width={poster.width}
            height={poster.height}
            onOpen={onOpen}
            onFocusTitle={onFocusTitle}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ width: gap }} />}
        showsHorizontalScrollIndicator={false}
        style={{ height: poster.height + FOCUS_ROOM * 2 }}
        contentContainerStyle={{
          paddingHorizontal: screenPadding.x,
          paddingVertical: FOCUS_ROOM,
        }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  rail: { gap: spacing[1] },
});
