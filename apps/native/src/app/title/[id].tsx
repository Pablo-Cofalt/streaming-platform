import type { Episode, TitleDetail } from "@streaming/api-client";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalogQueries, useQuery } from "@/catalog/api";
import { runtime, seasonLabel, titleFacts } from "@/catalog/format";
import { useSession } from "@/session/session";
import { Artwork } from "@/ui/Artwork";
import { Button } from "@/ui/Button";
import { Focusable } from "@/ui/Focusable";
import { LoadState } from "@/ui/LoadState";
import { playComingSoon } from "@/ui/notice";
import { Text } from "@/ui/Text";
import { colors, radius, spacing, useTheme } from "@/ui/theme";

/** A movie or a series: facts, synopsis, genres and, for series, seasons and episodes. */
export default function TitleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const profileId = session.status === "signed-in" ? session.profile?.id : undefined;
  const title = useQuery(profileId && id ? catalogQueries.title(id, profileId) : null);

  return (
    <View style={styles.root}>
      {title.data ? (
        <Detail title={title.data} />
      ) : (
        <LoadState error={title.error} onRetry={title.retry} />
      )}
    </View>
  );
}

function Detail({ title }: { title: TitleDetail }) {
  const router = useRouter();
  const { tv, type, formFactor, screenPadding, poster, contentWidth } = useTheme();
  const insets = useSafeAreaInsets();
  const [seasonIndex, setSeasonIndex] = useState(0);
  const season = title.seasons[seasonIndex];
  const wide = formFactor !== "mobile";
  const artWidth = wide ? Math.round(poster.width * 1.6) : contentWidth - screenPadding.x * 2;

  const info = (
    <View style={[styles.info, wide && styles.flex]}>
      <Text
        variant="hero"
        accessibilityRole="header"
        style={
          tv && { fontSize: Math.round(type.hero * 0.7), lineHeight: Math.round(type.hero * 0.75) }
        }
      >
        {title.name}
      </Text>
      <Text variant="small" tone="muted">
        {titleFacts(title)}
      </Text>
      {!!title.genres.length && (
        <Text variant="small" tone="primary">
          {title.genres.map((g) => g.name).join(" · ")}
        </Text>
      )}
      <View style={styles.actions}>
        <Button label="Reproducir" onPress={playComingSoon} preferredFocus={tv} />
        {!tv && <Button label="Volver" variant="ghost" onPress={() => router.back()} />}
      </View>
      {!!title.synopsis && <Text style={styles.synopsis}>{title.synopsis}</Text>}
    </View>
  );

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, screenPadding.y),
        paddingBottom: Math.max(insets.bottom, screenPadding.y),
        paddingHorizontal: screenPadding.x,
        gap: spacing[8],
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.top, wide && styles.row]}>
        {wide ? info : null}
        <Artwork
          id={title.id}
          name={title.name}
          url={title.posterUrl ?? title.backdropUrl}
          style={{ width: artWidth, height: Math.round(artWidth * (wide ? 1.5 : 1.25)) }}
        />
        {wide ? null : info}
      </View>

      {season && (
        <View style={styles.episodes}>
          {title.seasons.length > 1 ? (
            <View style={styles.chips}>
              {title.seasons.map((s, i) => (
                <Focusable
                  key={s.id}
                  onPress={() => setSeasonIndex(i)}
                  ringRadius={radius.full}
                  accessibilityLabel={seasonLabel(s)}
                  style={[styles.chip, i === seasonIndex && styles.chipActive]}
                >
                  <Text variant="small" tone={i === seasonIndex ? "default" : "muted"}>
                    {seasonLabel(s)}
                  </Text>
                </Focusable>
              ))}
            </View>
          ) : (
            <Text variant="title" accessibilityRole="header">
              Capítulos
            </Text>
          )}
          {season.episodes.map((episode) => (
            <EpisodeRow key={episode.id} episode={episode} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function EpisodeRow({ episode }: { episode: Episode }) {
  const { formFactor } = useTheme();
  const stillWidth = formFactor === "mobile" ? 128 : 176;
  return (
    <Focusable
      onPress={playComingSoon}
      accessibilityLabel={`Capítulo ${episode.number}: ${episode.name}`}
      style={styles.episode}
    >
      {episode.stillUrl && (
        <Artwork
          id={episode.id}
          name={episode.name}
          url={episode.stillUrl}
          showName={false}
          style={{ width: stillWidth, height: Math.round((stillWidth * 9) / 16) }}
        />
      )}
      <View style={styles.flex}>
        <Text numberOfLines={1}>
          {episode.number}. {episode.name}
        </Text>
        {episode.runtimeMinutes && (
          <Text variant="small" tone="muted">
            {runtime(episode.runtimeMinutes)}
          </Text>
        )}
        {!!episode.synopsis && (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {episode.synopsis}
          </Text>
        )}
      </View>
    </Focusable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  top: { gap: spacing[6] },
  row: { flexDirection: "row", alignItems: "flex-start" },
  info: { gap: spacing[2] },
  actions: { flexDirection: "row", gap: spacing[3], marginTop: spacing[2] },
  synopsis: { marginTop: spacing[2] },
  episodes: { gap: spacing[3] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing[2] },
  chip: {
    borderRadius: radius.full,
    paddingHorizontal: spacing[4],
    minHeight: 40,
    justifyContent: "center",
    backgroundColor: colors.secondary,
  },
  chipActive: { backgroundColor: colors.border },
  episode: {
    flexDirection: "row",
    gap: spacing[4],
    padding: spacing[3],
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    alignItems: "center",
  },
});
