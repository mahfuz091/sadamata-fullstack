import React from "react";
import { FlatList, StyleSheet } from "react-native";
import { spacing } from "@/theme";
import ProductCard from "./ProductCard";

export default function ProductRow({ items = [] }) {
  return (
    <FlatList
      horizontal
      data={items}
      keyExtractor={(item) => String(item.id || item.productId || item.title)}
      renderItem={({ item }) => (
        <ProductCard item={item} style={styles.card} />
      )}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },
  card: { width: 150 },
});
