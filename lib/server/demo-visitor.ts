import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/utils/prisma";

const COOKIE_NAME = "raynta_demo_visitor";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getDemoVisitorId(): Promise<string | null> {
  if (process.env.DEMO_MODE !== "true") {
    return null;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const visitor = await prisma.demoVisitor.findUnique({
    where: {
      tokenHash: hashToken(token),
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  if (!visitor || visitor.expiresAt <= new Date()) {
    return null;
  }

  return visitor.id;
}
