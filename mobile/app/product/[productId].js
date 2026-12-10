import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import RemoteImage from "@/components/RemoteImage";
import Price from "@/components/Price";
import { ErrorState, Loading } from "@/components/StateViews";
import { catalogApi } from "@/api/endpoints";
import { useCart } from "@/context/CartProvider";
import { colors, radii, spacing } from "@/theme";

const SIZES = ["M", "L", "XL", "XXL"];

export default function ProductScreen() {
  const { productId } = useLocalSearchParams();
  const { width } = useWindowDimensions();
  const { addItem } = useCart();
  const [color, setColor] = useState(null);
  const [fit, setFit] = useState(null);
  const [size, setSize] = useState("M");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["product", String(productId)],
    queryFn: () => catalogApi.product(String(productId)),
    enabled: Boolean(productId),
  });

  const variants = data?.variants || [];

  const colors = useMemo(
    () => [...new Set(variants.map((variant) => variant.color).filter(Boolean))],
    [variants]
  );
  const fits = useMemo(
    () => [...new Set(variants.map((variant) => variant.fitType).filter(Boolean))],
    [variants]
  );

  const activeColor = color || colors[0] || null;
  const activeFit = fit || fits[0] || null;

  const images = useMemo(() => {
    const list = [];
    if (data?.previewUrl) list.push(data.previewUrl);
    variants.forEach((variant) => {
      if (variant.frontImgUrl) list.push(variant.frontImgUrl);
      if (variant.backImgUrl) list.push(variant.backImgUrl);
    });
    return [...new Set(list)];
  }, [variants, data?.previewUrl]);

  const selectedVariant =
    variants.find(
      (variant) =>
        (!activeColor || variant.color === activeColor) &&
        (!activeFit || variant.fitType === activeFit)
    ) || variants[0];

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Loading label="Loading product…" />
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ErrorState message={error?.message} onRetry={refetch} />
      </SafeAreaView>
    );
  }

  const handleAdd = () => {
    addItem({
      productId: data.id,
      productCode: data.productId,
      title: data.title,
      brand: data.Brand?.name || data.brandName || "",
      price: Number(data.price),
      color: activeColor,
      size,
      fit: activeFit,
      imageKey: selectedVariant?.frontImg || null,
      imageUrl:
        selectedVariant?.frontImgUrl || data.previewUrl || images[0] || null,
      quantity: 1,
    });

    Alert.alert("Added to cart", "Item added to your cart.", [
      { text: "Keep shopping", style: "cancel" },
      { text: "View cart", onPress: () => router.push("/cart") },
    ]);
  };

  return (
    <View style={styles.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View>
          <FlatList
            horizontal
            pagingEnabled
            data={images.length ? images : [null]}
            keyExtractor={(uri, index) => String(uri || index)}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item: uri }) => (
              <RemoteImage
                uri={uri}
                style={{ width, height: width * 1.05 }}
                contentFit="cover"
                iconSize={48}
              />
            )}
            ListEmptyComponent={null}
          />
          <TouchableOpacity style={styles.back} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.ink} />
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          {(data.Brand?.name || data.brandName) ? (
            <Text style={styles.brand}>{data.Brand?.name || data.brandName}</Text>
          ) : null}
          <Text style={styles.title}>{data.title}</Text>
          <Price value={data.price} style={styles.price} />

          {colors.length ? (
            <View style={styles.block}>
              <Text style={styles.label}>Color</Text>
              <View style={styles.row}>
                {colors.map((value) => {
                  const isActive = value === activeColor;
                  const isHex = String(value).startsWith("#");
                  return (
                    <TouchableOpacity
                      key={value}
                      onPress={() => setColor(value)}
                      style={[
                        styles.colorChip,
                        isActive && styles.colorChipActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: isHex ? value : colors.plate },
                        ]}
                      />
                      {!isHex ? (
                        <Text style={styles.colorText}>{value}</Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {fits.length ? (
            <View style={styles.block}>
              <Text style={styles.label}>Fit</Text>
              <View style={styles.row}>
                {fits.map((value) => {
                  const isActive = value === activeFit;
                  return (
                    <TouchableOpacity
                      key={value}
                      onPress={() => setFit(value)}
                      style={[styles.pill, isActive && styles.pillActive]}
                    >
                      <Text
                        style={[styles.pillText, isActive && styles.pillTextActive]}
                      >
                        {value}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.block}>
            <Text style={styles.label}>Size</Text>
            <View style={styles.row}>
              {SIZES.map((value) => {
                const isActive = value === size;
                return (
                  <TouchableOpacity
                    key={value}
                    onPress={() => setSize(value)}
                    style={[styles.pill, isActive && styles.pillActive]}
                  >
                    <Text
                      style={[styles.pillText, isActive && styles.pillTextActive]}
                    >
                      {value}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {data.description ? (
            <View style={styles.block}>
              <Text style={styles.label}>Description</Text>
              <Text style={styles.description}>{data.description}</Text>
            </View>
          ) : null}

          {data.reviews?.length ? (
            <View style={styles.block}>
              <Text style={styles.label}>Reviews ({data.reviews.length})</Text>
              {data.reviews.slice(0, 3).map((review) => (
                <View key={review.id} style={styles.review}>
                  <Text style={styles.reviewName}>
                    {review.user?.name || "Customer"}
                  </Text>
                  <Text style={styles.reviewRating}>{"★".repeat(review.rating)}</Text>
                  {review.comment ? (
                    <Text style={styles.reviewText}>{review.comment}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.footerLabel}>Total</Text>
          <Price value={data.price} style={styles.footerPrice} />
        </View>
        <TouchableOpacity style={styles.addButton} onPress={handleAdd}>
          <Ionicons name="bag-add-outline" size={20} color={colors.white} />
          <Text style={styles.addText}>Add to cart</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  back: {
    position: "absolute",
    top: 16,
    left: 16,
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: spacing.lg, gap: spacing.md },
  brand: { fontSize: 12, color: colors.muted, textTransform: "uppercase" },
  title: { fontSize: 22, fontWeight: "700", color: colors.ink, lineHeight: 28 },
  price: { fontSize: 20 },
  block: { gap: spacing.sm, marginTop: spacing.sm },
  label: { fontSize: 14, fontWeight: "700", color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  colorChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  colorChipActive: { borderColor: colors.primary },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colorText: { fontSize: 12, color: colors.ink },
  pill: {
    minWidth: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
  },
  pillActive: { borderColor: colors.primary, backgroundColor: "#fff2e8" },
  pillText: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  pillTextActive: { color: colors.primaryDark },
  description: { fontSize: 14, lineHeight: 21, color: colors.text },
  review: {
    backgroundColor: colors.plateAlt,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: 2,
  },
  reviewName: { fontWeight: "600", color: colors.ink },
  reviewRating: { color: colors.star },
  reviewText: { color: colors.text },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerLabel: { fontSize: 11, color: colors.muted },
  footerPrice: { fontSize: 18 },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  addText: { color: colors.white, fontWeight: "700", fontSize: 15 },
});
