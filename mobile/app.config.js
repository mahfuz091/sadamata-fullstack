const apiUrl = process.env.EXPO_PUBLIC_API_URL || "";

export default ({ config }) => ({
  ...config,
  extra: {
    ...(config.extra || {}),
    apiUrl,
  },
});
