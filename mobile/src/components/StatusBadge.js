import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing } from "@/theme";

const STATUS_COLORS = {
  PENDING: colors.warning,
  PAID: colors.success,
  FAILED: colors.danger,
  CANCELLED: colors.muted,
  SHIPPED: colors.link,
  COMPLETED: colors.success,
  RETURNED: colors.danger,
};

export default function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || colors.muted;
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
});
