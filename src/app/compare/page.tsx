"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Lock,
  Search,
  Calculator,
  ArrowLeft,
} from "lucide-react";

// ---------- Types ----------

interface StoreRecord {
  id: string;
  name: string;
  _count: { storeProducts: number };
}

interface StoreProduct {
  id: string;
  storeId: string;
  title: string;
  priceCents: number;
  isOnSale: boolean;
  salePriceCents: number | null;
  store: { id: string; name: string };
}

interface ProductResult {
  id: string;
  canonicalName: string;
  brand: string | null;
  category: string | null;
  sizeValue: number | null;
  sizeUnit: string | null;
  score: number;
  storeProducts: StoreProduct[];
}

interface ListItemLocal {
  id: string;
  queryText: string;
  quantity: number;
  lockedStoreId: string | null;
  chosenProductId: string | null;
  chosenProductTitle: string | null;
  allowSubstitution: boolean;
}

interface ItemDecision {
  listItemId: string;
  queryText: string;
  quantity: number;
  chosenStoreId: string;
  chosenStoreName: string;
  chosenProductId: string;
  chosenProductTitle: string;
  effectivePrice: number;
  totalPrice: number;
  reason: string;
}

interface CartResult {
  perStoreTotals: Record<
    string,
    { storeId: string; storeName: string; total: number }
  >;
  perItemDecisions: ItemDecision[];
  cheapestHybridTotal: number;
  cheapestSingleStoreTotal: number;
  cheapestSingleStoreId: string;
  cheapestSingleStoreName: string;
  savingsVsNextBest: number;
}

// ---------- Helpers ----------

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

let nextLocalId = 1;

// ---------- Component ----------

export default function ComparePage() {
  // State
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  const [zipCode, setZipCode] = useState("");
  const [items, setItems] = useState<ListItemLocal[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ProductResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [listId, setListId] = useState<string | null>(null);
  const [cartResult, setCartResult] = useState<CartResult | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [productPickerItem, setProductPickerItem] =
    useState<ListItemLocal | null>(null);
  const [pickerResults, setPickerResults] = useState<ProductResult[]>([]);

  // Load stores
  useEffect(() => {
    fetch("/api/stores")
      .then((r) => r.json())
      .then((data: StoreRecord[]) => {
        setStores(data);
        // Select all by default
        setSelectedStoreIds(data.map((s) => s.id));
      })
      .catch(() => toast.error("Failed to load stores"));
  }, []);

  // Create a list on first load
  useEffect(() => {
    fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Shopping List" }),
    })
      .then((r) => r.json())
      .then((data: { id: string }) => setListId(data.id))
      .catch(() => toast.error("Failed to create list"));
  }, []);

  // Search products
  const handleSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) {
        setSearchResults([]);
        return;
      }
      setIsSearching(true);
      try {
        const params = new URLSearchParams({ q });
        if (selectedStoreIds.length > 0) {
          params.set("storeIds", selectedStoreIds.join(","));
        }
        const res = await fetch(`/api/products/search?${params}`);
        const data = await res.json();
        setSearchResults(data);
      } catch {
        toast.error("Search failed");
      } finally {
        setIsSearching(false);
      }
    },
    [selectedStoreIds]
  );

  useEffect(() => {
    const timer = setTimeout(() => handleSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery, handleSearch]);

  // Store selection toggle
  const toggleStore = (storeId: string) => {
    setSelectedStoreIds((prev) =>
      prev.includes(storeId)
        ? prev.filter((id) => id !== storeId)
        : [...prev, storeId]
    );
    setCartResult(null);
  };

  // Add item from search
  const addItemFromProduct = (product: ProductResult) => {
    const newItem: ListItemLocal = {
      id: `local-${nextLocalId++}`,
      queryText: product.canonicalName,
      quantity: 1,
      lockedStoreId: null,
      chosenProductId: product.id,
      chosenProductTitle:
        product.storeProducts[0]?.title || product.canonicalName,
      allowSubstitution: true,
    };
    setItems((prev) => [...prev, newItem]);
    setSearchQuery("");
    setSearchResults([]);
    setCartResult(null);
  };

  // Add freeform item
  const addFreeformItem = () => {
    if (!searchQuery.trim()) return;
    const newItem: ListItemLocal = {
      id: `local-${nextLocalId++}`,
      queryText: searchQuery.trim(),
      quantity: 1,
      lockedStoreId: null,
      chosenProductId: null,
      chosenProductTitle: null,
      allowSubstitution: true,
    };
    setItems((prev) => [...prev, newItem]);
    setSearchQuery("");
    setSearchResults([]);
    setCartResult(null);
  };

  // Update item
  const updateItem = (id: string, updates: Partial<ListItemLocal>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
    setCartResult(null);
  };

  // Remove item
  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setCartResult(null);
  };

  // Compute cart
  const computeCart = async () => {
    if (!listId || items.length === 0 || selectedStoreIds.length === 0) {
      toast.error("Add items and select stores first");
      return;
    }

    setIsComputing(true);
    try {
      // Save items to list first
      await fetch("/api/lists", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listId,
          items: items.map((item) => ({
            queryText: item.queryText,
            quantity: item.quantity,
            lockedStoreId: item.lockedStoreId,
            chosenProductId: item.chosenProductId,
            allowSubstitution: item.allowSubstitution,
          })),
        }),
      });

      // Compute cart
      const res = await fetch("/api/cart/compute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId, storeIds: selectedStoreIds }),
      });
      const data = await res.json();
      if (res.ok) {
        setCartResult(data);
      } else {
        toast.error(data.error || "Failed to compute cart");
      }
    } catch {
      toast.error("Failed to compute cart");
    } finally {
      setIsComputing(false);
    }
  };

  // Product picker for ambiguous items
  const openProductPicker = async (item: ListItemLocal) => {
    setProductPickerItem(item);
    try {
      const params = new URLSearchParams({ q: item.queryText });
      if (selectedStoreIds.length > 0) {
        params.set("storeIds", selectedStoreIds.join(","));
      }
      const res = await fetch(`/api/products/search?${params}`);
      const data = await res.json();
      setPickerResults(data);
    } catch {
      toast.error("Search failed");
    }
  };

  const selectProduct = (product: ProductResult) => {
    if (productPickerItem) {
      updateItem(productPickerItem.id, {
        chosenProductId: product.id,
        chosenProductTitle:
          product.storeProducts[0]?.title || product.canonicalName,
      });
      setProductPickerItem(null);
      setPickerResults([]);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" /> Home
              </Button>
            </Link>
            <h1 className="text-2xl font-bold">SmartMarket</h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-[280px_1fr_360px] gap-6">
          {/* Left Panel: Store Selector */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Stores</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label htmlFor="zip" className="text-sm text-muted-foreground">
                    Zip Code
                  </Label>
                  <Input
                    id="zip"
                    placeholder="e.g. 43215"
                    value={zipCode}
                    onChange={(e) => setZipCode(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <Separator />
                <div className="space-y-2">
                  {stores.map((store) => (
                    <button
                      key={store.id}
                      onClick={() => toggleStore(store.id)}
                      className="w-full text-left"
                    >
                      <Badge
                        variant={
                          selectedStoreIds.includes(store.id)
                            ? "default"
                            : "outline"
                        }
                        className="w-full justify-between py-2 px-3 cursor-pointer"
                      >
                        <span>{store.name}</span>
                        <span className="text-xs opacity-70">
                          {store._count.storeProducts} items
                        </span>
                      </Badge>
                    </button>
                  ))}
                  {stores.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No stores found. Seed the database first.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Center: Shopping List */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Shopping List
                  {items.length > 0 && (
                    <Badge variant="secondary">{items.length}</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Search / Add */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search products or type item name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchResults.length === 0) {
                        addFreeformItem();
                      }
                    }}
                    className="pl-10"
                  />
                  {/* Search dropdown */}
                  {searchQuery.trim() && (
                    <div className="absolute z-10 mt-1 w-full bg-popover border rounded-md shadow-md max-h-64 overflow-y-auto">
                      {isSearching && (
                        <div className="p-3 text-sm text-muted-foreground">
                          Searching...
                        </div>
                      )}
                      {!isSearching && searchResults.length === 0 && (
                        <button
                          className="w-full text-left p-3 hover:bg-accent text-sm"
                          onClick={addFreeformItem}
                        >
                          <Plus className="inline h-4 w-4 mr-2" />
                          Add &quot;{searchQuery}&quot; as custom item
                        </button>
                      )}
                      {searchResults.map((product) => (
                        <button
                          key={product.id}
                          className="w-full text-left p-3 hover:bg-accent border-b last:border-b-0"
                          onClick={() => addItemFromProduct(product)}
                        >
                          <div className="font-medium text-sm">
                            {product.canonicalName}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-1">
                            {product.brand && (
                              <Badge variant="outline" className="text-xs">
                                {product.brand}
                              </Badge>
                            )}
                            {product.storeProducts.map((sp) => (
                              <Badge
                                key={sp.id}
                                variant="secondary"
                                className="text-xs"
                              >
                                {sp.store.name}:{" "}
                                {formatCents(
                                  sp.isOnSale && sp.salePriceCents
                                    ? sp.salePriceCents
                                    : sp.priceCents
                                )}
                                {sp.isOnSale && (
                                  <span className="ml-1 text-green-600">
                                    SALE
                                  </span>
                                )}
                              </Badge>
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* List items */}
                {items.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>Your list is empty.</p>
                    <p className="text-sm">
                      Search for products above to start building your list.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 border rounded-lg"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {item.chosenProductTitle || item.queryText}
                        </div>
                        {item.chosenProductId && (
                          <div className="text-xs text-muted-foreground">
                            Matched product
                          </div>
                        )}
                        {!item.chosenProductId && (
                          <button
                            className="text-xs text-blue-600 hover:underline"
                            onClick={() => openProductPicker(item)}
                          >
                            Choose specific product
                          </button>
                        )}

                        {/* Controls row */}
                        <div className="flex flex-wrap items-center gap-3 mt-2">
                          {/* Quantity */}
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                updateItem(item.id, {
                                  quantity: Math.max(1, item.quantity - 1),
                                })
                              }
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center text-sm font-medium">
                              {item.quantity}
                            </span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() =>
                                updateItem(item.id, {
                                  quantity: item.quantity + 1,
                                })
                              }
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>

                          {/* Lock to store */}
                          <Select
                            value={item.lockedStoreId || "none"}
                            onValueChange={(val) =>
                              updateItem(item.id, {
                                lockedStoreId: val === "none" ? null : val,
                              })
                            }
                          >
                            <SelectTrigger className="h-7 w-[130px] text-xs">
                              <Lock className="h-3 w-3 mr-1" />
                              <SelectValue placeholder="Any store" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Any store</SelectItem>
                              {stores
                                .filter((s) =>
                                  selectedStoreIds.includes(s.id)
                                )
                                .map((s) => (
                                  <SelectItem key={s.id} value={s.id}>
                                    {s.name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>

                          {/* Substitution toggle */}
                          <div className="flex items-center gap-1">
                            <Switch
                              id={`sub-${item.id}`}
                              checked={item.allowSubstitution}
                              onCheckedChange={(checked) =>
                                updateItem(item.id, {
                                  allowSubstitution: checked,
                                })
                              }
                              className="scale-75"
                            />
                            <Label
                              htmlFor={`sub-${item.id}`}
                              className="text-xs text-muted-foreground"
                            >
                              Subs
                            </Label>
                          </div>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Compute button */}
                {items.length > 0 && (
                  <div className="mt-4">
                    <Button
                      className="w-full"
                      onClick={computeCart}
                      disabled={
                        isComputing || selectedStoreIds.length === 0
                      }
                    >
                      <Calculator className="h-4 w-4 mr-2" />
                      {isComputing ? "Computing..." : "Find Cheapest Cart"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Panel: Results */}
          <div className="space-y-4">
            {!cartResult && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Calculator className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>Add items and click &quot;Find Cheapest Cart&quot;</p>
                  <p className="text-sm mt-1">
                    Results will appear here with price breakdowns.
                  </p>
                </CardContent>
              </Card>
            )}

            {cartResult && (
              <>
                {/* Summary Cards */}
                <Card className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                  <CardContent className="pt-4 pb-4">
                    <div className="text-sm text-muted-foreground">
                      Cheapest Hybrid Cart
                    </div>
                    <div className="text-3xl font-bold text-green-700 dark:text-green-400">
                      {formatCents(cartResult.cheapestHybridTotal)}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Mix & match across stores
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4 pb-4">
                    <div className="text-sm text-muted-foreground">
                      Best Single Store
                    </div>
                    <div className="text-2xl font-bold">
                      {formatCents(cartResult.cheapestSingleStoreTotal)}
                    </div>
                    <div className="text-sm font-medium">
                      {cartResult.cheapestSingleStoreName}
                    </div>
                    {cartResult.savingsVsNextBest > 0 && (
                      <div className="text-xs text-green-600 mt-1">
                        Saves {formatCents(cartResult.savingsVsNextBest)} vs
                        next best store
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Per-store totals */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Per-Store Totals</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {Object.values(cartResult.perStoreTotals).map((st) => (
                        <div
                          key={st.storeId}
                          className="flex justify-between text-sm"
                        >
                          <span>{st.storeName}</span>
                          <span className="font-medium">
                            {formatCents(st.total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Itemized decisions */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Item Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {cartResult.perItemDecisions.map((dec) => (
                        <div
                          key={dec.listItemId}
                          className="border-b last:border-b-0 pb-2"
                        >
                          <div className="flex justify-between text-sm">
                            <span className="font-medium truncate max-w-[180px]">
                              {dec.chosenProductTitle}
                            </span>
                            <span className="font-medium">
                              {formatCents(dec.totalPrice)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs text-muted-foreground mt-0.5">
                            <span>
                              {dec.chosenStoreName} &middot;{" "}
                              {formatCents(dec.effectivePrice)} &times;{" "}
                              {dec.quantity}
                            </span>
                            <span>{dec.reason}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Product Picker Modal */}
      <Dialog
        open={!!productPickerItem}
        onOpenChange={() => {
          setProductPickerItem(null);
          setPickerResults([]);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Choose Product for &quot;{productPickerItem?.queryText}&quot;
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {pickerResults.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No matching products found.
              </p>
            )}
            {pickerResults.map((product) => (
              <button
                key={product.id}
                className="w-full text-left p-3 border rounded-lg hover:bg-accent"
                onClick={() => selectProduct(product)}
              >
                <div className="font-medium text-sm">
                  {product.canonicalName}
                </div>
                {product.brand && (
                  <div className="text-xs text-muted-foreground">
                    {product.brand}
                  </div>
                )}
                <div className="flex flex-wrap gap-1 mt-1">
                  {product.storeProducts.map((sp) => (
                    <Badge key={sp.id} variant="secondary" className="text-xs">
                      {sp.store.name}:{" "}
                      {formatCents(
                        sp.isOnSale && sp.salePriceCents
                          ? sp.salePriceCents
                          : sp.priceCents
                      )}
                    </Badge>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
