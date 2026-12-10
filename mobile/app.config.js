const apiUrl = process.env.EXPO_PUBLIC_API_URL || "";

export default {
  expo: {
    name: "Sadamata",
    slug: "sadamata",
    scheme: "sadamata",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.sadamata.app",
    },
    android: {
      package: "com.sadamata.app",
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/android-icon-foreground.png",
        backgroundImage: "./assets/android-icon-background.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
    },
    web: {
      bundler: "metro",
      favicon: "./assets/favicon.png",
    },
    plugins: [
      "expo-router",
      "expo-image",
      "expo-secure-store",
      "expo-web-browser",
      "expo-splash-screen",
    ],
    experiments: {
      typedRoutes: false,
    },
    extra: {
      apiUrl,
    },
  },
};
