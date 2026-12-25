import { prisma } from "@/utils/prisma";
import { ContactStatus } from "@prisma/client";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import SupportPageClient from "@/components/admin/support/supportPage-client";
import AdminHeaderUI from "@/components/admin/adminHeaderUI";
import { getAuthPayload } from "@/lib/server/auth";
import { redirect } from "next/navigation";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    priority?: string;
    page?: string;
  }>;
}) {
  const tenant = await getDefaultTenant();

  const { userId, role } = await getAuthPayload();

  if (!userId) {
    redirect("/login");
  }

  if (role !== "ADMIN" && role !== "OWNER") {
    redirect("/");
  }

  if (!tenant) return <div>No tenant found</div>;

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    redirect("/");
  }

  const contactScope = {
    tenantId: tenant.id,
    ...(demoMode ? { demoVisitorId } : {}),
  };

  const params = await searchParams;

  const statusParam = params.status?.toUpperCase();
  const priorityParam = params.priority?.toUpperCase();
  const requestedPage = Math.max(
    1,
    Number.parseInt(params.page || "1", 10) || 1,
  );

  const pageSize = 10;

  const [unreadCount, urgentCount, allCount, resolvedCount, user] =
    await Promise.all([
      prisma.contact.count({
        where: {
          ...contactScope,
          status: ContactStatus.UNREAD,
        },
      }),

      prisma.contact.count({
        where: {
          ...contactScope,
          priority: "HIGH",
        },
      }),

      prisma.contact.count({
        where: contactScope,
      }),

      prisma.contact.count({
        where: {
          ...contactScope,
          status: "RESOLVED",
        },
      }),

      prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          name: true,
          email: true,
          avatarUrl: true,
        },
      }),
    ]);

  const whereClause: any = {
    ...contactScope,
  };

  if (statusParam) {
    whereClause.status = statusParam;
  }

  if (priorityParam) {
    whereClause.priority = priorityParam;
  }

  const totalMessages = await prisma.contact.count({
    where: whereClause,
  });

  const totalPages = Math.ceil(totalMessages / pageSize);

  const currentPage =
    totalPages === 0 ? 1 : Math.min(requestedPage, totalPages);

  const messages = await prisma.contact.findMany({
    where: whereClause,
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  });

  const admin = {
    name: user?.name,
    email: user?.email,
    avatarUrl: user?.avatarUrl,
  };

  return (
    <>
      <AdminHeaderUI
        title="Support"
        subtitle="Manage messages from customers"
        admin={admin}
      />
      <SupportPageClient
        messages={messages}
        allCount={allCount}
        statusParam={statusParam}
        urgentCount={urgentCount}
        priorityParam={priorityParam}
        unreadCount={unreadCount}
        currentPage={currentPage}
        totalPages={totalPages}
        totalMessages={totalMessages}
        pageSize={pageSize}
      />
    </>
  );
}
