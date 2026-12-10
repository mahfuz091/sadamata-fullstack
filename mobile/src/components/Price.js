import React from "react";
import { Text } from "react-native";
import { colors } from "@/theme";
import { formatPrice } from "@/utils/format";

export default function Price({ value, style, color = colors.link }) {
  return (
    <Text style={[{ color, fontWeight: "700", fontSize: 16 }, style]}>
      {formatPrice(value)}
    </Text>
  );
}
