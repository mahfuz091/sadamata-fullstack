import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBadge from "@/components/StatusBadge";
import { orderApi } from "@/api/endpoints";
import { useCart } from "@/context/CartProvider";
import { colors, radii, spacing } from "@/theme";
import { formatPrice } from "@/utils/format";

const FAILED = ["FAILED", "CANCELLED", "RETURNED"];

export default function OrderSuccessScreen() {
  const params = useLocalSearchParams();
  const orderId = String(params.orderId || "");
  const tranId = params.tranId ? String(params.tranId) : undefined;
  const { clear } = useCart();

  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const clearedRef = useRef(false);

  useEffect(() => {
    if (!orderId) {
      setError("Missing order reference.");
      return undefined;
    }

    let cancelled = false;
    let attempts = 0;

    const poll = async () => {
      try {
        const data = await orderApi.status(orderId, tranId);
        if (cancelled) return;
        setStatus(data);
        if (data.status === "PENDING") {
          if (attempts < 45) {
            attempts += 1;
            setTimeout(poll, 2000);
          } else {
            setTimedOut(true);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || "Could not load order status.");
      }
    };

    poll();
    return () => {
      cancelled = true;
    };
  }, [orderId, tranId]);

  const paid =
    status &&
    ["PAID", "SHIPPED", "COMPLETED"].includes(status.status);
  const failed = status && FAILED.includes(status.status);

  useEffect(() => {
    if (paid && !clearedRef.current) {
      clearedRef.current = true;
      clear();
    }
  }, [paid, clear]);

  const pending = !status && !error;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.body}>
        {pending ? (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>Confirming payment…</Text>
            <Text style={styles.muted}>
              This can take a few seconds. Please keep the app open.
            </Text>
          </>
        ) : error ? (
          <>
            <Ionicons name="alert-circle-outline" size={56} color={colors.danger} />
            <Text style={styles.title}>We couldn't confirm the payment</Text>
            <Text style={styles.muted}>{error}</Text>
          </>
        ) : failed ? (
          <>
            <Ionicons name="close-circle-outline" size={56} color={colors.danger} />
            <Text style={styles.title}>Payment {status.status.toLowerCase()}</Text>
            <Text style={styles.muted}>
              Your order was not completed. You can try again from your cart.
            </Text>
          </>
        ) : paid ? (
          <>
            <Ionicons name="checkmark-circle" size={64} color={colors.success} />
            <Text style={styles.title}>Order confirmed</Text>
            <Text style={styles.muted}>
              Thank you! We've received your order and will start processing it.
            </Text>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>
              {timedOut ? "Payment still processing" : "Finishing up…"}
            </Text>
            <Text style={styles.muted}>
              {timedOut
                ? "This can take a little longer. Check your orders shortly."
                : "Waiting for the gateway to confirm."}
            </Text>
          </>
        )}

        {status ? (
          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.muted}>Status</Text>
              <StatusBadge status={status.status} />
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.muted}>Total</Text>
              <Text style={styles.value}>{formatPrice(status.grandTotal)}</Text>
            </View>
            {status.paidAmount > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.muted}>Paid</Text>
                <Text style={styles.value}>{formatPrice(status.paidAmount)}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          {orderId ? (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() =>
                router.replace({
                  pathname: "/order/[id]",
                  params: { id: orderId, tran: tranId },
                })
              }
            >
              <Text style={styles.primaryText}>View order</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.replace("/shop")}
          >
            <Text style={styles.secondaryText}>Continue shopping</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
    textAlign: "center",
    marginTop: spacing.sm,
  },
  muted: { fontSize: 14, color: colors.text, textAlign: "center" },
  summary: {
    width: "100%",
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  value: { fontSize: 15, fontWeight: "700", color: colors.ink },
  actions: { width: "100%", gap: spacing.sm, marginTop: spacing.xl },
  primaryButton: {
    height: 50,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: colors.white, fontWeight: "700" },
  secondaryButton: {
    height: 50,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: colors.ink, fontWeight: "600" },
});
