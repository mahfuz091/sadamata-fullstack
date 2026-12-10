import React from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Screen from "@/components/Screen";
import ProductRow from "@/components/ProductRow";
import BrandRow from "@/components/BrandRow";
import Section from "@/components/Section";
import { ErrorState, Loading } from "@/components/StateViews";
import { catalogApi } from "@/api/endpoints";
import { colors, radii, spacing } from "@/theme";

// Mirrors the web home: a "… Merchandise Shop" brand row and a
// "… Merchandise" product row per category.
const MERCH_SECTIONS = [
  { slug: "music", label: "Music" },
  { slug: "movies", label: "Movie" },
  { slug: "drama", label: "Drama" },
  { slug: "bangladesh", label: "Bangladesh" },
];

export default function HomeScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["home"],
    queryFn: catalogApi.home,
  });

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Image
            source={require("../../assets/logo-sadamata.png")}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={styles.tagline}>Print-on-demand marketplace</Text>
        </View>
        <TouchableOpacity
          style={styles.searchButton}
          onPress={() => router.push("/shop")}
        >
          <Ionicons name="search" size={20} color={colors.ink} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <Loading label="Loading store…" />
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
          contentContainerStyle={styles.content}
        >
          {data?.categories?.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {data.categories.map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={styles.chip}
                  onPress={() =>
                    router.push(
                      `/shop?category=${encodeURIComponent(category.slug)}`
                    )
                  }
                >
                  <Text style={styles.chipText}>{category.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}

          {data?.featured?.length ? (
            <Section
              title="Featured"
              actionLabel="See all"
              onAction={() => router.push("/shop")}
            >
              <ProductRow items={data.featured} />
            </Section>
          ) : null}

          {data?.newArrivals?.length ? (
            <Section
              title="New arrivals"
              actionLabel="See all"
              onAction={() => router.push("/shop")}
            >
              <ProductRow items={data.newArrivals} />
            </Section>
          ) : null}

          {data?.bestSellers?.length ? (
            <Section
              title="Best sellers"
              actionLabel="See all"
              onAction={() => router.push("/shop")}
            >
              <ProductRow items={data.bestSellers} />
            </Section>
          ) : null}

          {MERCH_SECTIONS.map(({ slug, label }) => {
            const brands = data?.brands?.[slug]?.items || [];
            const products = data?.productsByCategory?.[slug] || [];
            if (!brands.length && !products.length) return null;
            return (
              <View key={slug}>
                {brands.length ? (
                  <Section title={`${label} Merchandise Shop`}>
                    <BrandRow items={brands} />
                  </Section>
                ) : null}
                {products.length ? (
                  <Section
                    title={`${label} Merchandise`}
                    actionLabel="See all"
                    onAction={() =>
                      router.push(
                        `/shop?category=${encodeURIComponent(slug)}`
                      )
                    }
                  >
                    <ProductRow items={products} />
                  </Section>
                ) : null}
              </View>
            );
          })}

          {!data?.featured?.length &&
          !data?.newArrivals?.length &&
          !data?.bestSellers?.length &&
          !MERCH_SECTIONS.some(
            ({ slug }) =>
              data?.brands?.[slug]?.items?.length ||
              data?.productsByCategory?.[slug]?.length
          ) ? (
            <View style={styles.empty}>
              <Ionicons name="storefront-outline" size={44} color={colors.muted} />
              <Text style={styles.emptyText}>No products available yet.</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { gap: 4 },
  logo: { width: 140, height: 35 },
  tagline: { fontSize: 12, color: colors.muted, marginTop: 2 },
  searchButton: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.plateAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { paddingBottom: spacing.xxl },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.lg },
  chip: {
    backgroundColor: colors.plate,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  empty: { alignItems: "center", padding: spacing.xxl, gap: spacing.sm },
  emptyText: { color: colors.text },
});
