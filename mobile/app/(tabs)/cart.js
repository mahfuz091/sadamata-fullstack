import React, { useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/Screen";
import RemoteImage from "@/components/RemoteImage";
import Price from "@/components/Price";
import { EmptyState } from "@/components/StateViews";
import { useCart, lineKey } from "@/context/CartProvider";
import { colors, radii, spacing } from "@/theme";
import { formatPrice, variantLabel } from "@/utils/format";

export default function CartScreen() {
  const {
    items,
    totals,
    validating,
    count,
    couponCode,
    setCouponCode,
    setQuantity,
    removeItem,
  } = useCart();
  const [couponInput, setCouponInput] = useState(couponCode);

  if (!items.length) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>Cart</Text>
        </View>
        <EmptyState
          icon="bag-handle-outline"
          title="Your cart is empty"
          message="Browse the shop and add items to your cart."
          action={
            <TouchableOpacity
              style={styles.shopButton}
              onPress={() => router.push("/shop")}
            >
              <Text style={styles.shopButtonText}>Start shopping</Text>
            </TouchableOpacity>
          }
        />
      </Screen>
    );
  }

  const summary = totals;
  const discount = summary?.discount || 0;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Cart</Text>
        <Text style={styles.count}>{count} item{count === 1 ? "" : "s"}</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => lineKey(item)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.line}>
            <RemoteImage uri={item.imageUrl} style={styles.image} />
            <View style={styles.lineBody}>
              <Text style={styles.lineTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.lineMeta}>
                {variantLabel(item.color, item.fit, item.size)}
              </Text>
              <View style={styles.lineFooter}>
                <Price value={item.price} />
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={styles.stepButton}
                    onPress={() =>
                      setQuantity(lineKey(item), item.quantity - 1)
                    }
                  >
                    <Ionicons name="remove" size={16} color={colors.ink} />
                  </TouchableOpacity>
                  <Text style={styles.qty}>{item.quantity}</Text>
                  <TouchableOpacity
                    style={styles.stepButton}
                    onPress={() =>
                      setQuantity(lineKey(item), item.quantity + 1)
                    }
                  >
                    <Ionicons name="add" size={16} color={colors.ink} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
            <TouchableOpacity
              style={styles.remove}
              onPress={() => removeItem(lineKey(item))}
            >
              <Ionicons name="trash-outline" size={18} color={colors.muted} />
            </TouchableOpacity>
          </View>
        )}
      />

      <View style={styles.summary}>
        <View style={styles.couponRow}>
          <TextInput
            style={styles.couponInput}
            value={couponInput}
            onChangeText={setCouponInput}
            placeholder="Coupon code"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={styles.couponButton}
            onPress={() => setCouponCode(couponInput.trim().toUpperCase())}
          >
            <Text style={styles.couponButtonText}>Apply</Text>
          </TouchableOpacity>
        </View>
        {couponCode && summary ? (
          <Text style={styles.couponApplied}>
            Coupon {couponCode} applied
          </Text>
        ) : null}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Subtotal</Text>
          <Text style={styles.totalValue}>
            {formatPrice(summary?.subtotal ?? 0)}
          </Text>
        </View>
        {discount > 0 ? (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Discount</Text>
            <Text style={[styles.totalValue, styles.discount]}>
              -{formatPrice(discount)}
            </Text>
          </View>
        ) : null}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Shipping</Text>
          <Text style={styles.totalValue}>Free</Text>
        </View>
        <View style={[styles.totalRow, styles.grandRow]}>
          <Text style={styles.grandLabel}>Total</Text>
          <Text style={styles.grandValue}>
            {formatPrice(summary?.grand ?? 0)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.checkout, !summary && styles.checkoutDisabled]}
          disabled={!summary || validating}
          onPress={() => router.push("/checkout")}
        >
          <Text style={styles.checkoutText}>
            {validating ? "Updating…" : "Proceed to checkout"}
          </Text>
          <Ionicons name="arrow-forward" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink },
  count: { fontSize: 13, color: colors.muted },
  list: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.lg },
  line: {
    flexDirection: "row",
    gap: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.md,
  },
  image: { width: 74, height: 90, borderRadius: radii.sm },
  lineBody: { flex: 1, gap: 4 },
  lineTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  lineMeta: { fontSize: 12, color: colors.muted },
  lineFooter: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  stepButton: { padding: spacing.sm },
  qty: { minWidth: 26, textAlign: "center", fontWeight: "600", color: colors.ink },
  remove: { padding: spacing.xs },
  summary: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.white,
  },
  couponRow: { flexDirection: "row", gap: spacing.sm },
  couponInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
  },
  couponButton: {
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    backgroundColor: colors.plateAlt,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  couponButtonText: { fontWeight: "600", color: colors.ink },
  couponApplied: { fontSize: 12, color: colors.success },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { fontSize: 13, color: colors.text },
  totalValue: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  discount: { color: colors.success },
  grandRow: { marginTop: spacing.xs },
  grandLabel: { fontSize: 16, fontWeight: "700", color: colors.ink },
  grandValue: { fontSize: 18, fontWeight: "800", color: colors.ink },
  checkout: {
    marginTop: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: spacing.md,
  },
  checkoutDisabled: { opacity: 0.6 },
  checkoutText: { color: colors.white, fontWeight: "700", fontSize: 15 },
  shopButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
  },
  shopButtonText: { color: colors.white, fontWeight: "600" },
});
