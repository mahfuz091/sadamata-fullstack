import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cartApi } from "@/api/endpoints";
import { readJson, writeJson } from "@/utils/storage";

const CART_KEY = "cart:v1";
const CartContext = createContext(null);

export function lineKey(item) {
  return [item.productId, item.color, item.size, item.fit].join("|");
}

function toServerItem(item) {
  return {
    productId: item.productId,
    quantity: item.quantity,
    color: item.color,
    size: item.size,
    fit: item.fit,
  };
}

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [totals, setTotals] = useState(null);
  const [removed, setRemoved] = useState([]);
  const [validating, setValidating] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const itemsRef = useRef(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    (async () => {
      const saved = await readJson(CART_KEY, []);
      setItems(Array.isArray(saved) ? saved : []);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) writeJson(CART_KEY, items);
  }, [items, loaded]);

  const signature = useMemo(
    () => JSON.stringify(items.map((item) => [lineKey(item), item.quantity])),
    [items]
  );

  useEffect(() => {
    let cancelled = false;

    if (!loaded || itemsRef.current.length === 0) {
      setTotals(null);
      setRemoved([]);
      return undefined;
    }

    setValidating(true);
    cartApi
      .validate(itemsRef.current.map(toServerItem), couponCode)
      .then((data) => {
        if (cancelled) return;
        setTotals(data);
        setRemoved(data.removed || []);

        const byKey = new Map(data.items.map((item) => [lineKey(item), item]));
        const removedIds = new Set((data.removed || []).map((item) => item.productId));

        setItems((prev) => {
          let changed = false;
          const next = [];

          prev.forEach((item) => {
            if (removedIds.has(item.productId) && !byKey.has(lineKey(item))) {
              changed = true;
              return;
            }
            const fresh = byKey.get(lineKey(item));
            if (!fresh) {
              next.push(item);
              return;
            }
            if (fresh.unitPrice !== item.price || fresh.productTitle !== item.title) {
              changed = true;
              next.push({
                ...item,
                price: fresh.unitPrice,
                title: fresh.productTitle,
              });
            } else {
              next.push(item);
            }
          });

          return changed ? next : prev;
        });
      })
      .catch(() => {
        if (!cancelled) setTotals(null);
      })
      .finally(() => {
        if (!cancelled) setValidating(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, couponCode, loaded]);

  const addItem = useCallback((raw) => {
    setItems((prev) => {
      const key = lineKey(raw);
      const existing = prev.find((item) => lineKey(item) === key);
      if (existing) {
        return prev.map((item) =>
          lineKey(item) === key
            ? { ...item, quantity: Math.min(99, item.quantity + (raw.quantity || 1)) }
            : item
        );
      }
      return [...prev, { ...raw, quantity: raw.quantity || 1 }];
    });
  }, []);

  const setQuantity = useCallback((key, quantity) => {
    setItems((prev) =>
      prev
        .map((item) =>
          lineKey(item) === key
            ? { ...item, quantity: Math.max(0, Math.min(99, quantity)) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((item) => lineKey(item) !== key));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    setTotals(null);
    setRemoved([]);
    setCouponCode("");
  }, []);

  const count = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      loaded,
      totals,
      removed,
      validating,
      count,
      couponCode,
      setCouponCode,
      addItem,
      setQuantity,
      removeItem,
      clear,
      lineKey,
    }),
    [
      items,
      loaded,
      totals,
      removed,
      validating,
      count,
      couponCode,
      addItem,
      setQuantity,
      removeItem,
      clear,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
