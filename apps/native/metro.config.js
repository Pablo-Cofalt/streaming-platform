// @ts-check
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Load each module when it is first used instead of all at launch. Expo leaves this off;
// on the low-end test TV it cuts start-up time noticeably (docs/spikes/tv-drm.md budget).
config.transformer.getTransformOptions = async () => ({
  transform: { experimentalImportSupport: true, inlineRequires: true },
});

module.exports = config;
