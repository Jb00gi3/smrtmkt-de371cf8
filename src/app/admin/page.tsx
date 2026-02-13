"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Upload, Shield, Database, AlertCircle } from "lucide-react";

interface HealthData {
  totals: {
    stores: number;
    products: number;
    storeProducts: number;
    aliases: number;
    lists: number;
  };
  stores: {
    id: string;
    name: string;
    productCount: number;
    lastImport: string | null;
  }[];
}

interface ImportResult {
  totalRows: number;
  imported: number;
  errors: string[];
  storeName: string;
  storeId: string;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [healthData, setHealthData] = useState<HealthData | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/health?password=${encodeURIComponent(password)}`
      );
      if (res.ok) {
        const data = await res.json();
        setHealthData(data);
      } else {
        toast.error("Failed to fetch health data");
      }
    } catch {
      toast.error("Failed to fetch health data");
    }
  }, [password]);

  const handleLogin = () => {
    // We don't verify locally — the API will verify
    setIsAuthenticated(true);
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchHealth();
    }
  }, [isAuthenticated, fetchHealth]);

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a CSV file");
      return;
    }

    setIsUploading(true);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "x-admin-password": password },
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        setImportResult(data);
        toast.success(
          `Imported ${data.imported}/${data.totalRows} rows for ${data.storeName}`
        );
        fetchHealth();
      } else {
        toast.error(data.error || "Upload failed");
      }
    } catch {
      toast.error("Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  // Login gate
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Admin Access
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                placeholder="Enter admin password"
                className="mt-1"
              />
            </div>
            <Button className="w-full" onClick={handleLogin}>
              Login
            </Button>
            <Link href="/">
              <Button variant="ghost" className="w-full mt-2">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to Home
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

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
            <h1 className="text-2xl font-bold">Admin</h1>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 max-w-4xl space-y-6">
        {/* Data Health */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Data Health
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!healthData && (
              <p className="text-muted-foreground">Loading...</p>
            )}
            {healthData && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">
                      {healthData.totals.stores}
                    </div>
                    <div className="text-xs text-muted-foreground">Stores</div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">
                      {healthData.totals.products}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Products
                    </div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">
                      {healthData.totals.storeProducts}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Store Products
                    </div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">
                      {healthData.totals.aliases}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Aliases
                    </div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">
                      {healthData.totals.lists}
                    </div>
                    <div className="text-xs text-muted-foreground">Lists</div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="font-semibold mb-2">Stores</h3>
                  <div className="space-y-2">
                    {healthData.stores.map((store) => (
                      <div
                        key={store.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div>
                          <div className="font-medium">{store.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {store.productCount} products
                          </div>
                        </div>
                        <div className="text-right">
                          {store.lastImport ? (
                            <Badge variant="secondary">
                              Last:{" "}
                              {new Date(store.lastImport).toLocaleDateString()}
                            </Badge>
                          ) : (
                            <Badge variant="outline">No imports</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                    {healthData.stores.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No stores yet. Upload a CSV or run the seed script.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* CSV Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload CSV
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Upload a CSV with columns: store_name, store_sku, title, upc,
              brand, category, size_value, size_unit, price, sale_price,
              is_on_sale, availability
            </div>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <Label htmlFor="csv-file">CSV File</Label>
                <Input
                  id="csv-file"
                  type="file"
                  accept=".csv"
                  onChange={(e) =>
                    setSelectedFile(e.target.files?.[0] || null)
                  }
                  className="mt-1"
                />
              </div>
              <Button
                onClick={handleUpload}
                disabled={isUploading || !selectedFile}
              >
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>

            {importResult && (
              <div className="mt-4 p-4 border rounded-lg">
                <h4 className="font-semibold mb-2">Import Results</h4>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    Store: <strong>{importResult.storeName}</strong>
                  </div>
                  <div>
                    Total rows: <strong>{importResult.totalRows}</strong>
                  </div>
                  <div>
                    Imported: <strong>{importResult.imported}</strong>
                  </div>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="mt-3">
                    <div className="flex items-center gap-1 text-sm text-destructive mb-1">
                      <AlertCircle className="h-4 w-4" />
                      {importResult.errors.length} errors
                    </div>
                    <div className="max-h-32 overflow-y-auto text-xs font-mono bg-muted p-2 rounded">
                      {importResult.errors.map((err, i) => (
                        <div key={i}>{err}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
