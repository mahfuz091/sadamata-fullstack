import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { colors, radii, spacing } from "@/theme";
import RemoteImage from "./RemoteImage";
import Price from "./Price";

export default function ProductCard({ item, style }) {
  const code = item.productId || item.id;
  const brand = item.brandName || item.Brand?.name || "";
  const image =
    item.previewUrl ||
    item.variants?.find((variant) => variant.frontImgUrl)?.frontImgUrl ||
    null;

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      activeOpacity={0.85}
      onPress={() => router.push(`/product/${encodeURIComponent(code)}`)}
    >
      <View style={styles.imageWrap}>
        <RemoteImage uri={image} style={styles.image} />
      </View>
      <View style={styles.body}>
        {brand ? (
          <Text style={styles.brand} numberOfLines={1}>
            {brand}
          </Text>
        ) : null}
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Price value={item.price} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  imageWrap: { aspectRatio: 0.82, backgroundColor: colors.plateAlt },
  image: { width: "100%", height: "100%" },
  body: { padding: spacing.sm, gap: 2 },
  brand: { fontSize: 11, color: colors.muted, textTransform: "uppercase" },
  title: { fontSize: 13, color: colors.ink, lineHeight: 18 },
});
