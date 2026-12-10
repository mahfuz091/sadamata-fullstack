import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radii, spacing } from "@/theme";

export function Loading({ label }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} size="large" />
      {label ? <Text style={styles.muted}>{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <View style={styles.center}>
      <Ionicons name="alert-circle-outline" size={44} color={colors.danger} />
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.muted}>{message || "Please try again."}</Text>
      {onRetry ? (
        <TouchableOpacity style={styles.button} onPress={onRetry}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function EmptyState({ icon = "bag-outline", title, message, action }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={48} color={colors.muted} />
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {message ? <Text style={styles.muted}>{message}</Text> : null}
      {action || null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  muted: {
    fontSize: 14,
    color: colors.text,
    textAlign: "center",
  },
  button: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
  },
  buttonText: { color: colors.white, fontWeight: "600" },
});
