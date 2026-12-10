import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { addressApi, checkoutApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthProvider";
import { useCart } from "@/context/CartProvider";
import { colors, radii, spacing } from "@/theme";
import { formatPrice } from "@/utils/format";

const emptyAddress = {
  firstName: "",
  lastName: "",
  phone: "",
  address: "",
  zipCode: "",
  email: "",
};

function AddressFields({ form, onChange }) {
  const field = (key, label, props = {}) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={form[key]}
        onChangeText={(value) => onChange(key, value)}
        placeholderTextColor={colors.muted}
        {...props}
      />
    </>
  );

  return (
    <>
      <View style={styles.rowFields}>
        <View style={styles.half}>
          {field("firstName", "First name")}
        </View>
        <View style={styles.half}>
          {field("lastName", "Last name")}
        </View>
      </View>
      {field("phone", "Phone", {
        keyboardType: "phone-pad",
        placeholder: "01XXXXXXXXX",
      })}
      {field("address", "Address", { placeholder: "House, road, area" })}
      <View style={styles.rowFields}>
        <View style={styles.half}>
          {field("zipCode", "ZIP code", { keyboardType: "number-pad" })}
        </View>
        <View style={styles.half}>
          {field("email", "Email (optional)", {
            autoCapitalize: "none",
            keyboardType: "email-address",
          })}
        </View>
      </View>
    </>
  );
}

export default function CheckoutScreen() {
  const { isLoggedIn, ready } = useAuth();
  const { items, totals, couponCode } = useCart();
  const queryClient = useQueryClient();

  const [guest, setGuest] = useState(emptyAddress);
  const [newAddress, setNewAddress] = useState(emptyAddress);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [paymentOption, setPaymentOption] = useState("FULL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const addressesQuery = useQuery({
    queryKey: ["addresses"],
    queryFn: addressApi.list,
    enabled: ready && isLoggedIn,
  });

  const addresses = addressesQuery.data?.addresses || [];

  useEffect(() => {
    if (!selectedAddressId && addresses.length) {
      setSelectedAddressId(
        (addresses.find((address) => address.isDefault) || addresses[0]).id
      );
    }
  }, [addresses, selectedAddressId]);

  const summary = totals;
  const partial = summary?.partialPayment;

  // Partial amount is independent of the current selection, so the option shows
  // the real 2% figure up front instead of the FULL total until it is tapped.
  const grandTotal = Number(summary?.grand ?? 0);
  const partialPercent = Number(partial?.percent || 0);
  const partialAmount =
    partialPercent > 0
      ? Math.round(grandTotal * partialPercent) / 100
      : 0;
  const partialDue = Math.max(grandTotal - partialAmount, 0);
  const payableNow =
    paymentOption === "PARTIAL" && partialPercent > 0
      ? partialAmount
      : grandTotal;

  const updateGuest = (key, value) =>
    setGuest((prev) => ({ ...prev, [key]: value }));
  const updateNewAddress = (key, value) =>
    setNewAddress((prev) => ({ ...prev, [key]: value }));

  const saveAddress = async () => {
    setError("");
    if (
      !newAddress.firstName ||
      !newAddress.lastName ||
      !newAddress.phone ||
      !newAddress.address
    ) {
      setError("Fill in first name, last name, phone and address.");
      return;
    }
    setBusy(true);
    try {
      const result = await addressApi.create(newAddress);
      await queryClient.invalidateQueries({ queryKey: ["addresses"] });
      setSelectedAddressId(result.address.id);
      setShowAddressForm(false);
      setNewAddress(emptyAddress);
    } catch (err) {
      setError(err?.message || "Could not save address.");
    } finally {
      setBusy(false);
    }
  };

  const placeOrder = async () => {
    setError("");

    if (!isLoggedIn) {
      if (!guest.firstName || !guest.phone || !guest.address) {
        setError("Enter your name, phone and delivery address.");
        return;
      }
    } else if (!selectedAddressId) {
      setError("Select or add a delivery address.");
      return;
    }

    const orderItems = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      color: item.color,
      size: item.size,
      fit: item.fit,
    }));

    const body = {
      items: orderItems,
      couponCode: couponCode || undefined,
      paymentOption,
      ...(isLoggedIn
        ? { addressId: selectedAddressId }
        : {
            guest: {
              firstName: guest.firstName,
              lastName: guest.lastName,
              phone: guest.phone,
              email: guest.email || undefined,
              address: guest.address,
              zipCode: guest.zipCode || undefined,
            },
          }),
    };

    setBusy(true);
    try {
      const session = await checkoutApi.session(body, { auth: isLoggedIn });
      await WebBrowser.openAuthSessionAsync(session.url, "sadamata://payment");
      router.replace({
        pathname: "/order/success",
        params: { orderId: session.orderId, tranId: session.tranId },
      });
    } catch (err) {
      setError(err?.message || "Could not start payment.");
    } finally {
      setBusy(false);
    }
  };

  if (!items.length) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.ink} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 22 }} />
        </View>
        <Text style={styles.emptyText}>Your cart is empty.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.ink} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 22 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery address</Text>

            {isLoggedIn ? (
              <>
                {addresses.map((address) => {
                  const active = address.id === selectedAddressId;
                  return (
                    <TouchableOpacity
                      key={address.id}
                      style={[styles.addressRow, active && styles.addressActive]}
                      onPress={() => setSelectedAddressId(address.id)}
                    >
                      <Ionicons
                        name={active ? "radio-button-on" : "radio-button-off"}
                        size={18}
                        color={active ? colors.primary : colors.muted}
                      />
                      <View style={styles.addressBody}>
                        <Text style={styles.addressName}>
                          {address.firstName} {address.lastName}
                        </Text>
                        <Text style={styles.muted}>{address.phone}</Text>
                        <Text style={styles.muted}>{address.address}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {addressesQuery.isLoading ? (
                  <ActivityIndicator color={colors.primary} />
                ) : null}

                {!addresses.length && !showAddressForm ? (
                  <Text style={styles.muted}>No saved addresses yet.</Text>
                ) : null}

                {showAddressForm ? (
                  <View style={styles.form}>
                    <AddressFields form={newAddress} onChange={updateNewAddress} />
                    <TouchableOpacity
                      style={styles.saveButton}
                      onPress={saveAddress}
                      disabled={busy}
                    >
                      <Text style={styles.saveButtonText}>Save address</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.addAddress}
                    onPress={() => setShowAddressForm(true)}
                  >
                    <Ionicons name="add" size={16} color={colors.link} />
                    <Text style={styles.addAddressText}>Add a new address</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <View style={styles.form}>
                <AddressFields form={guest} onChange={updateGuest} />
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Payment</Text>

            <TouchableOpacity
              style={[
                styles.optionRow,
                paymentOption === "FULL" && styles.optionActive,
              ]}
              onPress={() => setPaymentOption("FULL")}
            >
              <Ionicons
                name={paymentOption === "FULL" ? "radio-button-on" : "radio-button-off"}
                size={18}
                color={paymentOption === "FULL" ? colors.primary : colors.muted}
              />
              <Text style={styles.optionLabel}>Pay full amount</Text>
              <Text style={styles.optionValue}>
                {formatPrice(summary?.grand ?? 0)}
              </Text>
            </TouchableOpacity>

            {partial?.available ? (
              <TouchableOpacity
                style={[
                  styles.optionRow,
                  paymentOption === "PARTIAL" && styles.optionActive,
                ]}
                onPress={() => setPaymentOption("PARTIAL")}
              >
                <Ionicons
                  name={
                    paymentOption === "PARTIAL"
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={18}
                  color={
                    paymentOption === "PARTIAL" ? colors.primary : colors.muted
                  }
                />
                <View style={styles.optionBody}>
                  <Text style={[styles.optionLabel, { flex: 0 }]}>
                    Pay {partialPercent}% now
                  </Text>
                  <Text style={styles.muted}>
                    Due later {formatPrice(partialDue)}
                  </Text>
                </View>
                <Text style={styles.optionValue}>{formatPrice(partialAmount)}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Order summary</Text>
            <View style={styles.metaRow}>
              <Text style={styles.muted}>Items</Text>
              <Text style={styles.metaValue}>{items.length}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.muted}>Subtotal</Text>
              <Text style={styles.metaValue}>
                {formatPrice(summary?.subtotal ?? 0)}
              </Text>
            </View>
            {summary?.discount > 0 ? (
              <View style={styles.metaRow}>
                <Text style={styles.muted}>Discount</Text>
                <Text style={[styles.metaValue, { color: colors.success }]}>
                  -{formatPrice(summary.discount)}
                </Text>
              </View>
            ) : null}
            <View style={[styles.metaRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>
                {formatPrice(summary?.grand ?? 0)}
              </Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.payButton, busy && styles.payDisabled]}
            onPress={placeOrder}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.payText}>
                Pay {formatPrice(payableNow)}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerTitle: { fontWeight: "700", color: colors.ink, fontSize: 16 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  muted: { fontSize: 13, color: colors.text },
  error: {
    backgroundColor: "#fdecec",
    color: colors.danger,
    padding: spacing.md,
    borderRadius: radii.sm,
    fontSize: 13,
  },
  addressRow: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  addressActive: { borderColor: colors.primary },
  addressBody: { flex: 1, gap: 2 },
  addressName: { fontWeight: "600", color: colors.ink },
  addAddress: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  addAddressText: { color: colors.link, fontWeight: "600" },
  form: { gap: spacing.xs, marginTop: spacing.sm },
  rowFields: { flexDirection: "row", gap: spacing.sm },
  half: { flex: 1 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.ink,
    marginTop: spacing.sm,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
  },
  saveButton: {
    marginTop: spacing.md,
    height: 44,
    borderRadius: radii.sm,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: { color: colors.white, fontWeight: "600" },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  optionActive: { borderColor: colors.primary },
  optionBody: { flex: 1, gap: 2 },
  optionLabel: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.ink },
  optionValue: { fontSize: 14, fontWeight: "700", color: colors.ink },
  metaRow: { flexDirection: "row", justifyContent: "space-between" },
  metaValue: { fontSize: 13, color: colors.ink, fontWeight: "600" },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  totalLabel: { fontSize: 15, fontWeight: "700", color: colors.ink },
  totalValue: { fontSize: 16, fontWeight: "800", color: colors.ink },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  payButton: {
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  payDisabled: { opacity: 0.7 },
  payText: { color: colors.white, fontWeight: "700", fontSize: 16 },
  emptyText: { textAlign: "center", color: colors.text, marginTop: spacing.xxl },
});
