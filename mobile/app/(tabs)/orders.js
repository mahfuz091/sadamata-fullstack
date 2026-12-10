import React from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/Screen";
import RemoteImage from "@/components/RemoteImage";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, Loading } from "@/components/StateViews";
import { orderApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthProvider";
import { colors, radii, spacing } from "@/theme";
import { formatDate, formatPrice } from "@/utils/format";

export default function OrdersScreen() {
  const { isLoggedIn, ready } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["orders"],
    queryFn: () => orderApi.list(1, 20),
    enabled: ready && isLoggedIn,
  });

  if (ready && !isLoggedIn) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>Orders</Text>
        </View>
        <EmptyState
          icon="receipt-outline"
          title="Sign in to see your orders"
          message="Your order history appears here once you sign in."
          action={
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.primaryButtonText}>Sign in</Text>
            </TouchableOpacity>
          }
        />
      </Screen>
    );
  }

  const orders = data?.orders || [];
  const images = data?.productImages || {};

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Orders</Text>
        {orders.length ? (
          <Text style={styles.count}>{data.total} total</Text>
        ) : null}
      </View>

      {isLoading ? (
        <Loading label="Loading orders…" />
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(order) => order.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: order }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.85}
              onPress={() =>
                router.push({
                  pathname: "/order/[id]",
                  params: { id: order.id },
                })
              }
            >
              <View style={styles.cardHeader}>
                <Text style={styles.orderId}>#{order.id.slice(-8)}</Text>
                <StatusBadge status={order.status} />
              </View>
              <Text style={styles.date}>{formatDate(order.createdAt)}</Text>

              <View style={styles.thumbs}>
                {order.items.slice(0, 4).map((item) => (
                  <RemoteImage
                    key={item.id}
                    uri={images[item.id]}
                    style={styles.thumb}
                    iconSize={18}
                  />
                ))}
                {order.items.length > 4 ? (
                  <View style={styles.more}>
                    <Text style={styles.moreText}>
                      +{order.items.length - 4}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.itemCount}>
                  {order.items.length} item{order.items.length === 1 ? "" : "s"}
                </Text>
                <Text style={styles.total}>{formatPrice(order.grandTotal)}</Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No orders yet"
              message="When you place an order it will show up here."
              action={
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => router.push("/shop")}
                >
                  <Text style={styles.primaryButtonText}>Start shopping</Text>
                </TouchableOpacity>
              }
            />
          }
        />
      )}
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
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderId: { fontWeight: "700", color: colors.ink },
  date: { fontSize: 12, color: colors.muted },
  thumbs: { flexDirection: "row", gap: spacing.sm },
  thumb: { width: 46, height: 54, borderRadius: radii.sm },
  more: {
    width: 46,
    height: 54,
    borderRadius: radii.sm,
    backgroundColor: colors.plate,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: { fontSize: 12, color: colors.muted, fontWeight: "600" },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  itemCount: { fontSize: 12, color: colors.text },
  total: { fontSize: 15, fontWeight: "700", color: colors.ink },
  primaryButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
  },
  primaryButtonText: { color: colors.white, fontWeight: "600" },
});
