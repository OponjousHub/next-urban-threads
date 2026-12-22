import { redirect } from "next/navigation";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { getAuthPayload } from "@/lib/server/auth";
import AdministratorsPageClient from "./adminPageClient";
import { prisma } from "@/utils/prisma";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { AdminSidebarProvider } from "@/store/admin-sidebar-context";
import AdminLayout from "@/components/admin/adminLayout";

export default async function AdministratorsPage() {
  const isDemoMode = process.env.DEMO_MODE === "true";

  if (isDemoMode) {
    const demoVisitorId = await getDemoVisitorId();

    if (!demoVisitorId) {
      redirect("/");
    }

    // First check whether this visitor already has an OWNER.
    const visitorOwner = await prisma.user.findFirst({
      where: {
        demoVisitorId,
        role: "OWNER",
        isDeleted: false,
      },
      select: { id: true },
    });

    // No OWNER exists: allow first-owner registration,
    // even when the visitor is logged in as a customer.
    if (!visitorOwner) {
      return <AdministratorsPageClient registrationRequired={true} />;
    }

    // An OWNER already exists. Require an authenticated admin.
    const auth = await getAuthPayload();

    if (!auth?.userId) {
      redirect("/login");
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: auth.userId,
        tenantId: auth.tenant?.id,
        demoVisitorId,
        isDeleted: false,
        status: "ACTIVE",
        role: { in: ["ADMIN", "OWNER"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        tenantId: true,
      },
    });

    if (!admin) redirect("/");

    return (
      <AdminSidebarProvider>
        <AdminLayout>
          <div>
            <AdminHeaderUI
              title="Administrators"
              subtitle="Manage the administrators who have access to your store."
              admin={admin}
            />
            <AdministratorsPageClient registrationRequired={false} />
          </div>
        </AdminLayout>
      </AdminSidebarProvider>
    );
  }

  // Normal production behaviour remains unchanged.
  const auth = await getAuthPayload();

  if (!auth?.userId) redirect("/login");
  if (auth.role !== "ADMIN" && auth.role !== "OWNER") redirect("/");

  const admin = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      tenantId: true,
    },
  });

  if (!admin) redirect("/login");

  return (
    <AdminSidebarProvider>
      <AdminLayout>
        <div>
          <AdminHeaderUI
            title="Administrators"
            subtitle="Manage the administrators who have access to your store."
            admin={admin}
          />
          <AdministratorsPageClient registrationRequired={false} />
        </div>
      </AdminLayout>
    </AdminSidebarProvider>
  );
}
