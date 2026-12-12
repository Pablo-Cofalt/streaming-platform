import { useCallback, useEffect, useRef, useState, memo } from "react";
import { Animated, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useVideoPlayer, VideoView, type VideoSource } from "expo-video";
import { Image as ExpoImage } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import DrmInfo, { type DeviceInfo, type WidevineInfo } from "../modules/drm-info";
import { frameStats, type FrameStats } from "./metrics";

// Noir Cinema values from packages/ui-tokens (copied: the spike lives outside the workspace).
const C = {
  bg: "#0F0D0C",
  card: "#1A1816",
  surface: "#272320",
  fg: "#F2EEE7",
  muted: "#9E978E",
  gold: "#DA9E3F",
  accent: "#751E2D",
};

const LICENSE = "https://proxy.uat.widevine.com/proxy?provider=widevine_test";
const STREAMS: Record<string, { label: string; source: VideoSource }> = {
  widevine: {
    label: "Widevine (DASH, hasta 856p)",
    source: {
      uri: "https://storage.googleapis.com/wvmedia/cenc/h264/tears/tears_hd.mpd",
      drm: { type: "widevine", licenseServer: LICENSE },
    },
  },
  clear: {
    label: "Sin DRM (DASH, mismo video)",
    source: { uri: "https://storage.googleapis.com/wvmedia/clear/h264/tears/tears.mpd" },
  },
};

type Screen = { name: "menu" } | { name: "player"; stream: string } | { name: "grid" };

/** One line per measurement, read with: adb logcat -s ReactNativeJS | grep SPIKE */
function report(kind: string, data: object) {
  console.log(`SPIKE ${JSON.stringify({ kind, ...data })}`);
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "menu" });
  const [results, setResults] = useState<string[]>([]);
  const add = useCallback((line: string) => setResults((r) => [line, ...r].slice(0, 8)), []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (screen.name === "menu") return false;
      setScreen({ name: "menu" });
      return true;
    });
    return () => sub.remove();
  }, [screen]);

  return (
    <View style={s.root}>
      {screen.name === "menu" && <Menu go={setScreen} results={results} />}
      {screen.name === "player" && <Player stream={screen.stream} onResult={add} />}
      {screen.name === "grid" && <Grid onResult={add} />}
    </View>
  );
}

function Menu({ go, results }: { go: (s: Screen) => void; results: string[] }) {
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [wv, setWv] = useState<WidevineInfo | null>(null);

  useEffect(() => {
    const d = DrmInfo.getDeviceInfo();
    const w = DrmInfo.getWidevineInfo();
    setDevice(d);
    setWv(w);
    report("device", { ...d, widevine: w });
  }, []);

  return (
    <ScrollView contentContainerStyle={s.menu}>
      <Text style={s.logo}>
        MIRÁ<Text style={{ color: C.gold }}>.</Text> <Text style={s.mutedText}>prueba de TV</Text>
      </Text>
      <View style={s.infoCard}>
        <Text style={s.label}>DISPOSITIVO</Text>
        <Text style={s.body}>
          {device
            ? `${device.manufacturer} ${device.model} · Android SDK ${device.sdk} · ${device.abis} · ${device.totalMemMb} MB RAM (${device.availMemMb} libres)`
            : "…"}
        </Text>
        <Text style={[s.label, { marginTop: 16 }]}>WIDEVINE</Text>
        <Text style={[s.body, { color: C.gold }]}>
          {wv
            ? wv.supported
              ? `Nivel ${wv.securityLevel} · versión ${wv.version} · HDCP ${wv.hdcpLevel} (máx. ${wv.maxHdcpLevel})`
              : "No soportado"
            : "…"}
        </Text>
      </View>
      <View style={s.buttons}>
        <Btn
          label="Reproducir con Widevine"
          onPress={() => go({ name: "player", stream: "widevine" })}
          first
        />
        <Btn label="Reproducir sin DRM" onPress={() => go({ name: "player", stream: "clear" })} />
        <Btn label="Grilla de pósters" onPress={() => go({ name: "grid" })} />
      </View>
      {results.length > 0 && (
        <View style={s.infoCard}>
          <Text style={s.label}>RESULTADOS</Text>
          {results.map((r, i) => (
            <Text key={i} style={s.body}>
              {r}
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Btn({ label, onPress, first }: { label: string; onPress: () => void; first?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      hasTVPreferredFocus={first}
      style={({ focused }) => [s.btn, focused && s.btnFocused]}
    >
      {({ focused }) => <Text style={[s.btnText, focused && { color: C.bg }]}>{label}</Text>}
    </Pressable>
  );
}

function Player({ stream, onResult }: { stream: string; onResult: (line: string) => void }) {
  const { label, source } = STREAMS[stream]!;
  const t0 = useRef(performance.now());
  const [status, setStatus] = useState("Cargando…");
  const [firstFrameMs, setFirstFrameMs] = useState<number | null>(null);
  const [track, setTrack] = useState("");

  const player = useVideoPlayer(source, (p) => {
    p.play();
  });

  useEffect(() => {
    const subs = [
      player.addListener("statusChange", ({ status, error }) => {
        const ms = Math.round(performance.now() - t0.current);
        setStatus(error ? `Error: ${error.message}` : `${status} (${ms} ms)`);
        report("status", { stream, status, ms, error: error?.message });
      }),
      player.addListener("videoTrackChange", ({ videoTrack }) => {
        if (videoTrack?.size) {
          const t = `${videoTrack.size.width}x${videoTrack.size.height}`;
          setTrack(t);
          report("track", { stream, track: t });
        }
      }),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [player, stream]);

  const onFirstFrame = () => {
    const ms = Math.round(performance.now() - t0.current);
    setFirstFrameMs(ms);
    report("firstFrame", { stream, ms });
    onResult(`${label}: primer cuadro en ${ms} ms`);
  };

  return (
    <View style={s.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
        onFirstFrameRender={onFirstFrame}
      />
      <View style={s.overlay}>
        <Text style={s.label}>{label.toUpperCase()}</Text>
        <Text style={s.body}>{status}</Text>
        <Text style={[s.body, { color: C.gold }]}>
          {firstFrameMs === null ? "Esperando primer cuadro…" : `Primer cuadro: ${firstFrameMs} ms`}
        </Text>
        {track !== "" && <Text style={s.body}>Calidad: {track}</Text>}
        <Text style={s.mutedText}>Atrás para volver</Text>
      </View>
    </View>
  );
}

const ROWS = Array.from({ length: 8 }, (_, r) => ({
  id: `row-${r}`,
  title: [
    "Seguir viendo",
    "Películas populares",
    "Series",
    "Estrenos",
    "Acción",
    "Drama",
    "Comedia",
    "Documentales",
  ][r]!,
  items: Array.from({ length: 24 }, (_, i) => r * 24 + i),
}));

const POSTER_URL = (n: number) => `https://picsum.photos/id/${(n % 80) + 10}/176/264`;

/**
 * Focus feedback runs on the native driver: focusing a poster starts two
 * animations and never re-renders React.
 */
const Poster = memo(function Poster({ n }: { n: number }) {
  const focus = useRef(new Animated.Value(0)).current;
  const to = (v: number) =>
    Animated.timing(focus, { toValue: v, duration: 120, useNativeDriver: true }).start();
  const scale = focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] });

  return (
    <Pressable onFocus={() => to(1)} onBlur={() => to(0)} style={s.poster}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <ExpoImage
          source={POSTER_URL(n)}
          recyclingKey={String(n)}
          cachePolicy="memory-disk"
          transition={0}
          style={s.posterImg}
        />
        <Animated.View pointerEvents="none" style={[s.ring, { opacity: focus }]} />
      </Animated.View>
      <Text style={s.posterTitle} numberOfLines={1}>
        Título {n + 1}
      </Text>
    </Pressable>
  );
});

const renderPoster = ({ item }: { item: number }) => <Poster n={item} />;

const Row = memo(function Row({ title, items }: { title: string; items: number[] }) {
  return (
    <View style={{ marginBottom: 24, height: 330 }}>
      <Text style={s.rowTitle}>{title}</Text>
      <FlashList
        horizontal
        data={items}
        keyExtractor={(n) => String(n)}
        renderItem={renderPoster}
        contentContainerStyle={{ paddingHorizontal: 48 }}
        ItemSeparatorComponent={Gap}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
});

const Gap = () => <View style={{ width: 20 }} />;

function Grid({ onResult }: { onResult: (line: string) => void }) {
  const stamps = useRef<number[]>([]);
  const [live, setLive] = useState<FrameStats | null>(null);

  useEffect(() => {
    // Warm the image cache for the first screens, like a real home would.
    void ExpoImage.prefetch(ROWS.slice(0, 3).flatMap((r) => r.items.slice(0, 10).map(POSTER_URL)));

    let raf = 0;
    const tick = (t: number) => {
      stamps.current.push(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const interval = setInterval(() => setLive(frameStats(stamps.current.slice(-300))), 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
      const total = frameStats(stamps.current);
      report("grid", total);
      onResult(
        `Grilla: ${total.avgFps} fps promedio, ${total.jankyPct}% cuadros lentos, p95 ${total.p95FrameMs} ms`,
      );
    };
  }, [onResult]);

  return (
    <View style={s.root}>
      <FlashList
        data={ROWS}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingVertical: 40 }}
        renderItem={({ item }) => <Row title={item.title} items={item.items} />}
      />
      <View style={s.fps}>
        <Text style={s.fpsText}>
          {live ? `${live.avgFps} fps · ${live.jankyPct}% lentos · p95 ${live.p95FrameMs} ms` : "…"}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  menu: { paddingHorizontal: 48, paddingVertical: 40, gap: 24 },
  logo: { color: C.fg, fontSize: 32, fontWeight: "600", letterSpacing: 8 },
  infoCard: { backgroundColor: C.card, borderRadius: 8, padding: 20 },
  label: { color: C.gold, fontSize: 14, letterSpacing: 3, marginBottom: 6 },
  body: { color: C.fg, fontSize: 18, lineHeight: 26 },
  mutedText: { color: C.muted, fontSize: 16, letterSpacing: 0 },
  buttons: { flexDirection: "row", gap: 20 },
  btn: { backgroundColor: C.surface, borderRadius: 4, paddingHorizontal: 28, paddingVertical: 16 },
  btnFocused: {
    backgroundColor: C.gold,
    borderWidth: 3,
    borderColor: C.gold,
    transform: [{ scale: 1.04 }],
  },
  btnText: { color: C.fg, fontSize: 18, fontWeight: "600" },
  overlay: {
    position: "absolute",
    left: 48,
    top: 27,
    backgroundColor: "#0F0D0CCC",
    borderRadius: 8,
    padding: 20,
    gap: 4,
  },
  rowTitle: { color: C.fg, fontSize: 24, fontWeight: "600", marginLeft: 48, marginBottom: 12 },
  poster: { width: 176 },
  posterImg: { width: 176, height: 264, borderRadius: 4, backgroundColor: C.surface },
  ring: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 4,
    borderWidth: 3,
    borderColor: C.gold,
  },
  posterTitle: { color: C.muted, fontSize: 16, marginTop: 6 },
  fps: {
    position: "absolute",
    right: 48,
    top: 27,
    backgroundColor: C.accent,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  fpsText: { color: C.fg, fontSize: 16, fontWeight: "600" },
});
