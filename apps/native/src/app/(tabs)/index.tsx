import type { Rail as RailData, TitleCard } from "@streaming/api-client";
import { FlashList } from "@shopify/flash-list";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { catalogQueries, usePrefetchTitle, useQuery } from "@/catalog/api";
import { pickHero } from "@/catalog/hero";
import { useOpenTitle } from "@/catalog/navigation";
import { useSession } from "@/session/session";
import { Hero } from "@/ui/Hero";
import { LoadState } from "@/ui/LoadState";
import { playComingSoon } from "@/ui/notice";
import { Rail } from "@/ui/Rail";
import { Text } from "@/ui/Text";
import { spacing, useTheme } from "@/ui/theme";

/** Home: a featured title, then the rows chosen in the catalog. */
export default function Home() {
  const session = useSession();
  const profileId = session.status === "signed-in" ? session.profile?.id : undefined;
  const home = useQuery(profileId ? catalogQueries.home(profileId) : null);
  const open = useOpenTitle();

  if (!profileId) return null;
  if (!home.data) {
    return (
      <View style={styles.root}>
        <LoadState error={home.error} onRetry={home.retry} />
      </View>
    );
  }
  return <HomeRows profileId={profileId} rails={home.data.rails} onOpen={open} />;
}

function HomeRows({
  profileId,
  rails,
  onOpen,
}: {
  profileId: string;
  rails: RailData[];
  onOpen: (title: TitleCard) => void;
}) {
  const { screenPadding, tv } = useTheme();
  const insets = useSafeAreaInsets();
  const hero = pickHero(profileId, rails);
  // TV: "Reproducir" takes focus when the home opens, and only then. If the list redraws
  // its header later, a still-preferred button would pull focus back from the sidebar.
  const [openingFocus, setOpeningFocus] = useState(tv);
  useEffect(() => {
    const timer = setTimeout(() => setOpeningFocus(false), 1500);
    return () => clearTimeout(timer);
  }, []);
  // The hero's synopsis comes with its detail, which also makes "Más info" open instantly.
  const detail = useQuery(hero ? catalogQueries.title(hero.id, profileId) : null);
  const prefetch = usePrefetchTitle(profileId);

  if (!hero) {
    return (
      <View style={[styles.root, styles.empty]}>
        <Text tone="muted">Todavía no hay nada para ver en este perfil.</Text>
      </View>
    );
  }

  return (
    <FlashList
      style={styles.root}
      data={rails}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <Rail rail={item} onOpen={onOpen} onFocusTitle={prefetch} />}
      ItemSeparatorComponent={() => <View style={{ height: tv ? spacing[4] : spacing[6] }} />}
      ListHeaderComponent={
        <View
          style={{ paddingTop: Math.max(insets.top, screenPadding.y), paddingBottom: spacing[6] }}
        >
          <Hero
            title={hero}
            synopsis={detail.data?.synopsis}
            onPlay={playComingSoon}
            onInfo={() => onOpen(hero)}
            preferredFocus={openingFocus}
          />
        </View>
      }
      contentContainerStyle={{ paddingBottom: screenPadding.y }}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  empty: { alignItems: "center", justifyContent: "center", padding: spacing[6] },
});
