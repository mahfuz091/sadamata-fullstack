import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import RemoteImage from "@/components/RemoteImage";
import { ErrorState, Loading } from "@/components/StateViews";
import StatusBadge from "@/components/StatusBadge";
import { orderApi } from "@/api/endpoints";
import { colors, radii, spacing } from "@/theme";
import { formatDate, formatPrice, variantLabel } from "@/utils/format";

export default function OrderDetailScreen() {
  const params = useLocalSearchParams();
  const id = String(params.id || "");
  const tran = params.tran ? String(params.tran) : undefined;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["order", id, tran],
    queryFn: () => orderApi.get(id, tran),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Loading label="Loading order…" />
      </SafeAreaView>
    );
  }

  if (isError || !data?.order) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ErrorState message={error?.message} onRetry={refetch} />
      </SafeAreaView>
    );
  }

  const { order, productImages } = data;
  const address = order.address || order.guestAddress;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order #{order.id.slice(-8)}</Text>
        <View style={styles.iconButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Status</Text>
            <StatusBadge status={order.status} />
          </View>
          <Text style={styles.muted}>Placed {formatDate(order.createdAt)}</Text>
          <View style={styles.metaRow}>
            <Text style={styles.muted}>Payment</Text>
            <Text style={styles.metaValue}>
              {order.paymentOption === "PARTIAL" ? "Partial" : "Full"}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.muted}>Paid</Text>
            <Text style={styles.metaValue}>{formatPrice(order.paidAmount)}</Text>
          </View>
          {order.dueAmount > 0 ? (
            <View style={styles.metaRow}>
              <Text style={styles.muted}>Due</Text>
              <Text style={styles.metaValue}>{formatPrice(order.dueAmount)}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Items</Text>
          {order.items.map((item) => (
            <View key={item.id} style={styles.item}>
              <RemoteImage
                uri={productImages?.[item.id]}
                style={styles.thumb}
                iconSize={18}
              />
              <View style={styles.itemBody}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.productTitle}
                </Text>
                <Text style={styles.muted}>
                  {variantLabel(item.color, item.fitType, item.size)} · Qty{" "}
                  {item.quantity}
                </Text>
              </View>
              <Text style={styles.itemPrice}>
                {formatPrice(item.unitPrice * item.quantity)}
              </Text>
            </View>
          ))}
        </View>

        {address ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery address</Text>
            <Text style={styles.addressName}>
              {address.firstName} {address.lastName}
            </Text>
            <Text style={styles.muted}>{address.phone}</Text>
            <Text style={styles.muted}>{address.address}</Text>
            {address.zipCode ? (
              <Text style={styles.muted}>ZIP {address.zipCode}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Summary</Text>
          <View style={styles.metaRow}>
            <Text style={styles.muted}>Subtotal</Text>
            <Text style={styles.metaValue}>{formatPrice(order.subtotal)}</Text>
          </View>
          {order.discount > 0 ? (
            <View style={styles.metaRow}>
              <Text style={styles.muted}>Discount</Text>
              <Text style={[styles.metaValue, styles.green]}>
                -{formatPrice(order.discount)}
              </Text>
            </View>
          ) : null}
          <View style={styles.metaRow}>
            <Text style={styles.muted}>Shipping</Text>
            <Text style={styles.metaValue}>Free</Text>
          </View>
          <View style={[styles.metaRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatPrice(order.grandTotal)}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontWeight: "700", color: colors.ink, fontSize: 16 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  muted: { fontSize: 13, color: colors.text },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 2,
  },
  metaValue: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  green: { color: colors.success },
  item: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  thumb: { width: 48, height: 56, borderRadius: radii.sm },
  itemBody: { flex: 1, gap: 2 },
  itemTitle: { fontSize: 13, fontWeight: "600", color: colors.ink },
  itemPrice: { fontSize: 13, fontWeight: "600", color: colors.ink },
  addressName: { fontWeight: "600", color: colors.ink },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  totalLabel: { fontSize: 15, fontWeight: "700", color: colors.ink },
  totalValue: { fontSize: 16, fontWeight: "800", color: colors.ink },
});
