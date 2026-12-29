"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readBasket, subscribeBasket, toggleBasketItem, type BasketEntry } from "@/lib/portal";

export function CatalogueActionButton({
  entry,
  bookRedirect = false,
  className,
}: {
  entry: BasketEntry;
  bookRedirect?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [basket, setBasket] = useState<BasketEntry[]>([]);

  useEffect(() => {
    setBasket(readBasket());
    return subscribeBasket(setBasket);
  }, []);

  const inBasket = basket.some((item) => item.kind === entry.kind && item.id === entry.id);

  function handleClick() {
    if (bookRedirect) {
      if (!inBasket) toggleBasketItem(entry);
      router.push("/basket");
      return;
    }
    const { items } = toggleBasketItem(entry);
    setBasket(items);
  }

  if (bookRedirect) {
    return (
      <button type="button" className={className || "primary-button"} onClick={handleClick}>
        Book a Test
      </button>
    );
  }

  return (
    <button
      type="button"
      className={inBasket ? "basket-added-btn" : className || "add-basket-btn"}
      onClick={handleClick}
    >
      {inBasket ? "In Basket ✓" : "+ Add to Basket"}
    </button>
  );
}
