import type { TitleCard } from "@streaming/api-client";
import { canSearch, catalogLimits } from "@streaming/domain";
import { FlashList } from "@shopify/flash-list";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalogQueries, useDebounced, usePrefetchTitle, useQuery } from "@/catalog/api";
import { columnsFor } from "@/catalog/format";
import { useOpenTitle } from "@/catalog/navigation";
import { useSession } from "@/session/session";
import { LoadState } from "@/ui/LoadState";
import { Poster } from "@/ui/Poster";
import { FOCUS_ROOM } from "@/ui/Rail";
import { Text } from "@/ui/Text";
import { TextField } from "@/ui/TextField";
import { colors, spacing, useTheme } from "@/ui/theme";

/** Pause in typing before searching: one request per word, not per key. */
const TYPING_PAUSE_MS = 300;

/** Search: results appear while typing, as a poster grid. */
export default function Search() {
  const session = useSession();
  const profileId = session.status === "signed-in" ? session.profile?.id : undefined;
  const { screenPadding, poster, gap, contentWidth, tv, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const open = useOpenTitle();
  const prefetch = usePrefetchTitle(profileId);
  const [text, setText] = useState("");
  const settled = useDebounced(text, TYPING_PAUSE_MS);
  const ready = !!profileId && canSearch(settled);
  const results = useQuery(ready ? catalogQueries.search(settled, profileId) : null);

  const width = contentWidth - screenPadding.x * 2;
  // Phones and tablets use the design's column count; on TV the sidebar takes room,
  // so as many posters as fit.
  const columns = tv ? columnsFor(width, poster.width, gap) : layout.gridColumns;
  // Posters share the row width evenly, keeping 2:3.
  const itemWidth = Math.floor((width - gap * (columns - 1)) / columns);
  const itemHeight = Math.round(itemWidth * 1.5);
  const items = results.data?.items ?? [];

  let message: string | null = null;
  if (!canSearch(text)) message = "Buscá por título, género o de qué se trata.";
  else if (ready && results.data && !items.length)
    message = `No encontramos nada para “${settled.trim()}”.`;

  return (
    <View
      style={[
        styles.root,
        { paddingTop: Math.max(insets.top, screenPadding.y), paddingHorizontal: screenPadding.x },
      ]}
    >
      <View style={styles.field}>
        <TextField
          label="Buscar"
          value={text}
          onChangeText={setText}
          placeholder="Películas, series, géneros"
          maxLength={catalogLimits.searchQuery.max}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          preferredFocus={tv}
        />
      </View>
      {message ? (
        <Text tone="muted" style={styles.message}>
          {message}
        </Text>
      ) : results.error ? (
        <LoadState error={results.error} onRetry={results.retry} />
      ) : !results.data ? (
        <ActivityIndicator color={colors.primary} style={styles.message} />
      ) : (
        <FlashList
          data={items}
          key={columns}
          numColumns={columns}
          keyExtractor={(t: TitleCard) => t.id}
          renderItem={({ item, index }) => (
            <View style={{ paddingRight: index % columns === columns - 1 ? 0 : gap }}>
              <Poster
                title={item}
                width={itemWidth}
                height={itemHeight}
                onOpen={open}
                onFocusTitle={prefetch}
              />
            </View>
          )}
          ItemSeparatorComponent={() => <View style={{ height: gap }} />}
          contentContainerStyle={{ paddingVertical: FOCUS_ROOM, paddingBottom: screenPadding.y }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  field: { marginBottom: spacing[4] },
  message: { marginTop: spacing[6] },
});
