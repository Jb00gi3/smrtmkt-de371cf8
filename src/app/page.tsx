import Link from "next/link";
import { ShoppingCart, DollarSign, Store, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">SmartMarket</h1>
          <nav className="flex gap-4">
            <Link href="/compare">
              <Button variant="ghost">Compare</Button>
            </Link>
            <Link href="/admin">
              <Button variant="ghost">Admin</Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-24 text-center">
        <h2 className="text-5xl font-bold tracking-tight mb-6">
          Stop Overpaying for Groceries
        </h2>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
          Build your shopping list once. SmartMarket compares prices across
          Kroger, Walmart, Target, and more to find you the cheapest cart —
          whether you shop at one store or mix and match.
        </p>
        <Link href="/compare">
          <Button size="lg" className="text-lg px-8 py-6">
            Start Comparing <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </Link>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid md:grid-cols-3 gap-8">
          <Card>
            <CardContent className="pt-6">
              <Store className="h-12 w-12 mb-4 text-primary" />
              <h3 className="text-xl font-semibold mb-2">
                Select Your Stores
              </h3>
              <p className="text-muted-foreground">
                Choose which stores you want to compare. We support local
                grocers and national chains alike.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <ShoppingCart className="h-12 w-12 mb-4 text-primary" />
              <h3 className="text-xl font-semibold mb-2">
                Build Your List
              </h3>
              <p className="text-muted-foreground">
                Search for products or type in freeform items. Set quantities,
                lock items to specific stores, and control substitutions.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <DollarSign className="h-12 w-12 mb-4 text-primary" />
              <h3 className="text-xl font-semibold mb-2">
                See Your Savings
              </h3>
              <p className="text-muted-foreground">
                Instantly see the cheapest hybrid cart, cheapest single-store
                option, per-store totals, and how much you save.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t mt-16">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          SmartMarket MVP — Compare grocery prices across stores
        </div>
      </footer>
    </div>
  );
}
