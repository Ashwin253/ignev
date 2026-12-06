"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { EvListing } from "../lib/wordpress";

type ProductSelectionContextValue = {
  selectedIndex: number;
  showBaas: boolean;
  selectedVariantSupportsBaas: boolean;
  selectedVariantName: string;
  activeVariants: EvListing["batteryVariants"];
  setSelectedIndex: (index: number) => void;
  setShowBaas: (value: boolean) => void;
  selectVariantByName: (variantName: string) => void;
};

const ProductSelectionContext = createContext<ProductSelectionContextValue | null>(null);

function normalizeVariantName(value: string | null | undefined) {
  return (value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function variantSupportsBaas(
  variant: EvListing["batteryVariants"][number] | undefined,
  baasVariants: EvListing["baasVariants"] = []
): boolean {
  if (!variant) return false;
  if (variant.has_baas) return true;
  if (variant.price_baas || variant.baseprice || variant.baas_monthly_rental) return true;
  return baasVariants.some((bv) =>
    (variant.id && bv.id && String(bv.id) === String(variant.id)) ||
    (variant.modelName && bv.modelName && normalizeVariantName(bv.modelName) === normalizeVariantName(variant.modelName))
  );
}

export function ProductSelectionProvider({ item, children }: { item: EvListing; children: React.ReactNode }) {
  const [selectedIndex, setSelectedIndexState] = useState(0);
  const [showBaasState, setShowBaasState] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const activeVariants = useMemo(
    () => (item.batteryVariants?.length ? item.batteryVariants : item.baasVariants || []),
    [item.batteryVariants, item.baasVariants]
  );

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const variantQuery = searchParams.get("variant");
    const baasQuery = searchParams.get("baas");

    let targetIndex = 0;
    if (variantQuery) {
      const normalizedQuery = normalizeVariantName(variantQuery);
      const index = activeVariants.findIndex((v) => normalizeVariantName(v.modelName) === normalizedQuery);
      if (index >= 0) {
        targetIndex = index;
      }
    } else if (baasQuery === "true") {
      const firstBaasIndex = activeVariants.findIndex((v) => variantSupportsBaas(v, item.baasVariants));
      if (firstBaasIndex >= 0) {
        targetIndex = firstBaasIndex;
      }
    }

    setSelectedIndexState(targetIndex);
    const targetVariant = activeVariants[targetIndex];
    setShowBaasState(baasQuery === "true" && variantSupportsBaas(targetVariant, item.baasVariants));
    setInitialized(true);
  }, [item, activeVariants]);

  const selectedVariantSupportsBaas = useMemo(
    () => variantSupportsBaas(activeVariants[selectedIndex], item.baasVariants),
    [activeVariants, selectedIndex, item.baasVariants]
  );

  const effectiveShowBaas = showBaasState && selectedVariantSupportsBaas;

  useEffect(() => {
    if (!initialized) return;

    const searchParams = new URLSearchParams(window.location.search);
    let changed = false;

    if (effectiveShowBaas) {
      if (searchParams.get("baas") !== "true") {
        searchParams.set("baas", "true");
        changed = true;
      }
    } else {
      if (searchParams.has("baas")) {
        searchParams.delete("baas");
        changed = true;
      }
    }

    const currentVariant = activeVariants[selectedIndex];
    const currentVariantName = currentVariant?.modelName;

    if (currentVariantName) {
      if (searchParams.get("variant") !== currentVariantName) {
        searchParams.set("variant", currentVariantName);
        changed = true;
      }
    }

    if (changed) {
      const newQuery = searchParams.toString();
      const newUrl = window.location.pathname + (newQuery ? `?${newQuery}` : "");
      window.history.replaceState(null, "", newUrl);
    }
  }, [selectedIndex, effectiveShowBaas, initialized, activeVariants]);

  const selectedVariantName = useMemo(() => {
    const variant = activeVariants[selectedIndex];
    return variant?.modelName || (variant?.capacity ? `${variant.capacity} kWh` : "");
  }, [activeVariants, selectedIndex]);

  const setSelectedIndex = (index: number) => {
    const clamped = index >= 0 && index < activeVariants.length ? index : 0;
    setSelectedIndexState(clamped);
    if (!variantSupportsBaas(activeVariants[clamped], item.baasVariants)) {
      setShowBaasState(false);
    }
  };

  const setShowBaas = (value: boolean) => {
    if (!value) {
      setShowBaasState(false);
      return;
    }
    if (variantSupportsBaas(activeVariants[selectedIndex], item.baasVariants)) {
      setShowBaasState(true);
      return;
    }
    const firstBaasIndex = activeVariants.findIndex((v) => variantSupportsBaas(v, item.baasVariants));
    if (firstBaasIndex >= 0) {
      setSelectedIndexState(firstBaasIndex);
      setShowBaasState(true);
    }
  };

  const selectVariantByName = (variantName: string) => {
    const index = activeVariants.findIndex((variant) => (
      variant.modelName === variantName || `${variant.capacity} kWh` === variantName
    ));
    if (index >= 0) setSelectedIndex(index);
  };

  return (
    <ProductSelectionContext.Provider
      value={{
        selectedIndex,
        showBaas: effectiveShowBaas,
        selectedVariantSupportsBaas,
        selectedVariantName,
        activeVariants,
        setSelectedIndex,
        setShowBaas,
        selectVariantByName,
      }}
    >
      {children}
    </ProductSelectionContext.Provider>
  );
}

export function useProductSelection() {
  const context = useContext(ProductSelectionContext);
  if (!context) throw new Error("useProductSelection must be used inside ProductSelectionProvider");
  return context;
}
