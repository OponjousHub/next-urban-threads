import { redirect } from "next/navigation";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { getAuthPayload } from "@/lib/server/auth";
import AdministratorsPageClient from "./adminPageClient";
import { prisma } from "@/utils/prisma";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export default async function AdministratorsPage() {
  const isDemoMode = process.env.DEMO_MODE === "true";

  if (isDemoMode) {
    const demoVisitorId = await getDemoVisitorId();

    if (!demoVisitorId) {
      redirect("/login");
    }

    const auth = await getAuthPayload();

    if (!auth?.userId) {
      const visitorOwner = await prisma.user.findFirst({
        where: {
          demoVisitorId,
          role: "OWNER",
          isDeleted: false,
        },
        select: { id: true },
      });

      if (visitorOwner) {
        return <AdministratorsPageClient registrationRequired={false} />;
      }

      return <AdministratorsPageClient registrationRequired={true} />;
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: auth.userId,
        demoVisitorId,
        isDeleted: false,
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

    if (!admin) redirect("/login");

    return (
      <div>
        <AdminHeaderUI
          title="Administrators"
          subtitle="Manage the administrators who have access to your store."
          admin={admin}
        />
        <AdministratorsPageClient registrationRequired={false} />
      </div>
    );
  }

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
    <div>
      <AdminHeaderUI
        title="Administrators"
        subtitle="Manage the administrators who have access to your store."
        admin={admin}
      />
      <AdministratorsPageClient registrationRequired={false} />
    </div>
  );
}
