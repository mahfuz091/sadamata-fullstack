import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/Screen";
import ProductCard from "@/components/ProductCard";
import { EmptyState, ErrorState, Loading } from "@/components/StateViews";
import { catalogApi } from "@/api/endpoints";
import { colors, radii, spacing } from "@/theme";

export default function ShopScreen() {
  const params = useLocalSearchParams();
  const category = params.category ? String(params.category) : undefined;
  const brandId = params.brandId ? String(params.brandId) : undefined;
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["products", query, category, brandId],
    queryFn: ({ pageParam }) => {
      if (category) {
        return catalogApi.categoryProducts(category, {
          page: pageParam || 1,
          pageSize: 12,
          q: query || undefined,
          brandId,
        });
      }
      return catalogApi.products({
        q: query || undefined,
        brandId,
        pageSize: 12,
        cursor: pageParam,
      });
    },
    initialPageParam: category ? 1 : undefined,
    getNextPageParam: (lastPage) => {
      if (category) {
        return lastPage.page < lastPage.totalPages
          ? lastPage.page + 1
          : undefined;
      }
      return lastPage.hasMore && lastPage.nextCursor
        ? lastPage.nextCursor
        : undefined;
    },
  });

  const items = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Shop</Text>
        {category ? (
          <Text style={styles.subtitle}>Category: "{category}"</Text>
        ) : brandId ? (
          <Text style={styles.subtitle}>Brand products</Text>
        ) : null}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder="Search products"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={() => setQuery(search.trim())}
          />
          {search ? (
            <TouchableOpacity
              onPress={() => {
                setSearch("");
                setQuery("");
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <Loading label="Loading products…" />
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id || item.productId)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <ProductCard item={item} style={styles.card} />}
          ListEmptyComponent={
            <EmptyState
              icon="pricetags-outline"
              title="No products found"
              message="Try a different search or category."
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator color={colors.primary} style={styles.footer} />
            ) : null
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  searchBox: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.plateAlt,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    height: 44,
  },
  input: { flex: 1, fontSize: 15, color: colors.ink },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  row: { gap: spacing.md },
  card: { flex: 1, marginBottom: spacing.md },
  footer: { paddingVertical: spacing.lg },
});
