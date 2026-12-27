import Header from "../components/header";
import Footer from "@/components/footer";

import { CartContextProvider } from "@/store/cart-context";
import { ProductContextProvider } from "@/store/products-context";
import { TenantProvider } from "@/store/tenant-provider-context";
import DemoVisitorInitializer from "@/components/demo/demo-visitor-initializer";
import StorefrontSessionTracker from "@/components/analytics/storefront-session-tracker";
import { getTenant } from "../lib/tenant/getTenant";
import { getEffectiveTenant } from "@/lib/tenant/getEffectiveTenant";
import DemoBanner from "@/components/demo/demo-banner";

import { Toaster } from "sonner";

import {
  darkenColor,
  lightenColor,
  lighterColor,
  lightestColor,
  hexToRgba,
} from "@/utils/color-shades";

import "./globals.css";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const baseTenant = await getTenant();
  const tenant = await getEffectiveTenant(baseTenant);

  return {
    title: tenant.name || "Online Store",
    description:
      "Discover quality products and enjoy a seamless shopping experience.",
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const baseTenant = await getTenant();
  const tenant = await getEffectiveTenant(baseTenant);

  const primaryColor = tenant.primaryColor || "#6366f1";

  const primaryDark = darkenColor(primaryColor, 20);
  const primaryLight = lightenColor(primaryColor, 20);
  const primaryLighter = lighterColor(primaryColor, 60);
  const primaryLightest = lightestColor(primaryColor, 70);
  const primaryRing = hexToRgba(primaryColor, 0.3);

  return (
    <html lang="en">
      <body
        style={
          {
            ["--color-primary" as any]: primaryColor,
            ["--color-primary-dark" as any]: primaryDark,
            ["--color-primary-light" as any]: primaryLight,
            ["--color-primary-lighter" as any]: primaryLighter,
            ["--color-primary-lightest" as any]: primaryLightest,
            ["--color-primary-ring" as any]: primaryRing,
          } as React.CSSProperties
        }
      >
        <TenantProvider tenant={tenant}>
          <ProductContextProvider>
            <CartContextProvider>
              <DemoVisitorInitializer />
              <StorefrontSessionTracker />

              <DemoBanner />

              <div className="flex min-h-screen flex-col">
                <Header />
                <main className="flex-1 pb-12">{children}</main>
                <Footer />
              </div>

              <Toaster
                position="top-center"
                richColors
                closeButton
                duration={6000}
              />
            </CartContextProvider>
          </ProductContextProvider>
        </TenantProvider>
      </body>
    </html>
  );
}
