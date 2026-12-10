import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Screen from "@/components/Screen";
import RemoteImage from "@/components/RemoteImage";
import { EmptyState } from "@/components/StateViews";
import { useAuth } from "@/context/AuthProvider";
import { colors, radii, spacing } from "@/theme";

function MenuRow({ icon, label, onPress, last }) {
  return (
    <TouchableOpacity
      style={[styles.menuRow, !last && styles.menuDivider]}
      onPress={onPress}
    >
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={18} color={colors.ink} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </TouchableOpacity>
  );
}

export default function AccountScreen() {
  const { user, isLoggedIn, ready, logout } = useAuth();

  if (ready && !isLoggedIn) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>Account</Text>
        </View>
        <EmptyState
          icon="person-circle-outline"
          title="Welcome to Sadamata"
          message="Sign in to track orders, save addresses and check out faster."
          action={
            <View style={styles.authButtons}>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => router.push("/login")}
              >
                <Text style={styles.primaryButtonText}>Sign in</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => router.push("/register")}
              >
                <Text style={styles.secondaryButtonText}>Create account</Text>
              </TouchableOpacity>
            </View>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>Account</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profile}>
          <RemoteImage
            uri={user?.profileImageUrl}
            style={styles.avatar}
            iconSize={26}
          />
          <View style={styles.profileBody}>
            <Text style={styles.name}>{user?.name || "Customer"}</Text>
            {user?.email ? <Text style={styles.muted}>{user.email}</Text> : null}
            {user?.phone ? <Text style={styles.muted}>{user.phone}</Text> : null}
          </View>
        </View>

        <View style={styles.menu}>
          <MenuRow
            icon="receipt-outline"
            label="My orders"
            onPress={() => router.push("/orders")}
          />
          <MenuRow
            icon="location-outline"
            label={`Saved addresses (${user?.addresses?.length || 0})`}
            onPress={() => router.push("/checkout")}
          />
          <MenuRow
            icon="bag-check-outline"
            label="Checkout"
            onPress={() => router.push("/checkout")}
          />
          <MenuRow
            icon="call-outline"
            label="Contact support"
            last
            onPress={() => {}}
          />
        </View>

        <TouchableOpacity style={styles.logout} onPress={logout}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  profile: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  avatar: { width: 64, height: 64, borderRadius: radii.pill },
  profileBody: { gap: 2 },
  name: { fontSize: 18, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 13, color: colors.text },
  menu: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  menuDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.plateAlt,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: "500" },
  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  logoutText: { color: colors.danger, fontWeight: "600" },
  authButtons: { gap: spacing.sm, marginTop: spacing.md, width: 220 },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    alignItems: "center",
  },
  primaryButtonText: { color: colors.white, fontWeight: "600" },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    alignItems: "center",
  },
  secondaryButtonText: { color: colors.ink, fontWeight: "600" },
});
