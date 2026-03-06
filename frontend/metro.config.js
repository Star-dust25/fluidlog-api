const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const config = getDefaultConfig(__dirname);

// Fix react-native-svg on Expo web (Metro doesn't apply .web.js extensions
// inside node_modules, so we redirect the whole package to its web entry).
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "react-native-svg") {
    return {
      filePath: path.resolve(
        __dirname,
        "node_modules/react-native-svg/lib/module/ReactNativeSVG.web.js",
      ),
      type: "sourceFile",
    };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./global.css" });
