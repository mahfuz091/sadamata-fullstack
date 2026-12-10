import React from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { colors, radii, spacing } from "@/theme";
import RemoteImage from "./RemoteImage";

export default function BrandRow({ items = [] }) {
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => String(item.id || item.brandSlug)}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.85}
          onPress={() =>
            router.push(`/shop?brandId=${encodeURIComponent(item.id)}`)
          }
        >
          <RemoteImage
            uri={item.previewUrl}
            style={styles.image}
            iconSize={22}
          />
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
        </TouchableOpacity>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },
  card: { width: 92, alignItems: "center", gap: spacing.xs },
  image: {
    width: 92,
    height: 92,
    borderRadius: radii.md,
    backgroundColor: colors.plateAlt,
  },
  name: {
    fontSize: 12,
    color: colors.ink,
    fontWeight: "600",
    textAlign: "center",
  },
});
