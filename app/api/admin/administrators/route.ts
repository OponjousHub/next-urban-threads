import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/utils/prisma";
import {
  requireOwner,
  requireAdminOrOwner,
  getLoggedInUserId,
} from "@/lib/server/auth";
import { getDefaultTenant } from "@/app/lib/getDefaultTenant";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";
import { CreateAdministratorSchema } from "@/modules/admin/admin.schema";
import AuthController from "@/modules/auth/auth.controller";

const isDemoMode = process.env.DEMO_MODE === "true";

export async function GET() {
  try {
    if (isDemoMode) {
      const demoVisitorId = await getDemoVisitorId();

      if (!demoVisitorId) {
        return NextResponse.json(
          {
            message: "Your demo session has expired. Please refresh the page.",
          },
          { status: 401 },
        );
      }

      const tenant = await getDefaultTenant();

      if (!tenant) {
        return NextResponse.json(
          { message: "Store not found." },
          { status: 404 },
        );
      }

      const userId = await getLoggedInUserId();

      if (!userId) {
        const existingOwner = await prisma.user.findFirst({
          where: {
            tenantId: tenant.id,
            demoVisitorId,
            role: "OWNER",
            isDeleted: false,
          },
          select: { id: true },
        });

        if (!existingOwner) {
          return NextResponse.json({
            registrationRequired: true,
            administrators: [],
            currentUserRole: null,
            user: null,
          });
        }

        return NextResponse.json(
          { message: "Please log in to manage administrators." },
          { status: 401 },
        );
      }

      const currentUser = await prisma.user.findFirst({
        where: {
          id: userId,
          tenantId: tenant.id,
          demoVisitorId,
          isDeleted: false,
          role: { in: ["OWNER", "ADMIN"] },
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

      if (!currentUser) {
        return NextResponse.json(
          { message: "You do not have access to this demo account." },
          { status: 403 },
        );
      }

      const administrators = await prisma.user.findMany({
        where: {
          tenantId: tenant.id,
          demoVisitorId,
          isDeleted: false,
          role: { in: ["OWNER", "ADMIN"] },
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      });

      return NextResponse.json({
        administrators,
        currentUserRole: currentUser.role,
        user: currentUser,
      });
    }

    const { user, tenant } = await requireAdminOrOwner();

    const administrators = await prisma.user.findMany({
      where: {
        tenantId: tenant.id,
        isDeleted: false,
        role: { in: ["OWNER", "ADMIN"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({
      administrators,
      currentUserRole: user.role,
      user,
    });
  } catch (error) {
    console.error("GET administrators error:", error);

    return NextResponse.json(
      { message: "Failed to fetch administrators." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = CreateAdministratorSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message: "Invalid administrator details.",
          errors: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const { fullName, email, password, country } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    if (isDemoMode) {
      const demoVisitorId = await getDemoVisitorId();

      if (!demoVisitorId) {
        return NextResponse.json(
          {
            message: "Your demo session has expired. Please refresh the page.",
          },
          { status: 401 },
        );
      }

      const tenant = await getDefaultTenant();

      if (!tenant) {
        return NextResponse.json(
          { message: "Store not found." },
          { status: 404 },
        );
      }

      const userId = await getLoggedInUserId();

      try {
        const administrator = await prisma.$transaction(
          async (tx) => {
            const existingOwner = await tx.user.findFirst({
              where: {
                tenantId: tenant.id,
                demoVisitorId,
                role: "OWNER",
                isDeleted: false,
              },
              select: { id: true },
            });

            let role: "OWNER" | "ADMIN";

            if (!existingOwner) {
              // The first administrator account belonging to this visitor becomes OWNER.
              role = "OWNER";

              // If already logged in, verify that the customer belongs
              // to this same demo visitor before allowing registration.
              if (userId) {
                const currentUser = await tx.user.findFirst({
                  where: {
                    id: userId,
                    tenantId: tenant.id,
                    demoVisitorId,
                    role: "USER",
                    status: "ACTIVE",
                    isDeleted: false,
                  },
                  select: { id: true },
                });

                if (!currentUser) {
                  throw new Error("OWNER_PERMISSION_REQUIRED");
                }
              }
            } else {
              // Further accounts can only be created by this visitor's OWNER.
              if (!userId) {
                throw new Error("OWNER_LOGIN_REQUIRED");
              }

              const currentOwner = await tx.user.findFirst({
                where: {
                  id: userId,
                  tenantId: tenant.id,
                  demoVisitorId,
                  role: "OWNER",
                  isDeleted: false,
                },
                select: { id: true },
              });

              if (!currentOwner) {
                throw new Error("OWNER_PERMISSION_REQUIRED");
              }

              role = "ADMIN";
            }

            const existingUser = await tx.user.findFirst({
              where: { email: normalizedEmail },
              select: { id: true },
            });

            if (existingUser) {
              throw new Error("EMAIL_ALREADY_EXISTS");
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            return tx.user.create({
              data: {
                name: fullName.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                country,
                role,
                tenant: { connect: { id: tenant.id } },
                demoVisitor: { connect: { id: demoVisitorId } },
              },
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                status: true,
                createdAt: true,
              },
            });
          },
          { isolationLevel: "Serializable" },
        );

        if (administrator.role === "OWNER") {
          // Authenticate the newly created OWNER through the normal login service.
          const loginResult = await AuthController.login({
            email: normalizedEmail,
            password,
          });

          const response = NextResponse.json(
            {
              message: "Your demo owner account has been created.",
              administrator,
              authenticated: true,
            },
            { status: 201 },
          );

          response.cookies.set("token", loginResult.token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 7,
          });

          return response;
        }

        return NextResponse.json(
          {
            message: "Administrator created successfully.",
            administrator,
          },
          { status: 201 },
        );
      } catch (error) {
        if (error instanceof Error) {
          if (error.message === "EMAIL_ALREADY_EXISTS") {
            return NextResponse.json(
              { message: "An account with this email already exists." },
              { status: 409 },
            );
          }

          if (error.message === "OWNER_LOGIN_REQUIRED") {
            return NextResponse.json(
              { message: "Please log in as the demo owner first." },
              { status: 401 },
            );
          }

          if (error.message === "OWNER_PERMISSION_REQUIRED") {
            return NextResponse.json(
              { message: "You are not permitted to create this account." },
              { status: 403 },
            );
          }
        }

        throw error;
      }
    }

    // Original non-demo behaviour: only an authenticated OWNER
    // can create another ADMIN account.
    const { tenant } = await requireOwner();

    const existingUser = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        tenantId: tenant.id,
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const administrator = await prisma.user.create({
      data: {
        name: fullName.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        country,
        role: "ADMIN",
        tenant: { connect: { id: tenant.id } },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "Administrator created successfully.",
        administrator,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST administrators error:", error);

    return NextResponse.json(
      { message: "Failed to create administrator." },
      { status: 500 },
    );
  }
}
