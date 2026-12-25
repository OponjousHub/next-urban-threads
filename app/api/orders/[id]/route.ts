import { NextResponse } from "next/server";
import {
  OrderStatus,
  PaymentStatus,
  TrackingEventType,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/utils/prisma";
import { requireAdminOrOwner } from "@/lib/server/auth";
import { getDemoVisitorId } from "@/lib/server/demo-visitor";

function getTrackingDetails(status: OrderStatus) {
  switch (status) {
    case OrderStatus.PENDING:
      return {
        title: "Order placed",
        description: "Your order has been received",
      };

    case OrderStatus.PROCESSING:
      return {
        title: "Order is being processed",
        description: "We are preparing your order",
      };

    case OrderStatus.SHIPPED:
      return {
        title: "Order shipped",
        description: "Your package is on the way",
      };

    case OrderStatus.OUT_FOR_DELIVERY:
      return {
        title: "Out for delivery",
        description: "Your package is out for delivery and will arrive today",
      };

    case OrderStatus.DELIVERED:
      return {
        title: "Order delivered",
        description: "Your order has been delivered",
      };

    case OrderStatus.CANCELLED:
      return {
        title: "Order cancelled",
        description: "This order has been cancelled",
      };

    default:
      return {
        title: "Order updated",
        description: `Order status changed to ${status}`,
      };
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const param = await params;

  let tenant;

  try {
    ({ tenant } = await requireAdminOrOwner());
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";

    return NextResponse.json(
      { error: message },
      { status: message === "Forbidden" ? 403 : 401 },
    );
  }

  const demoMode = process.env.DEMO_MODE === "true";
  const demoVisitorId = demoMode ? await getDemoVisitorId() : null;

  if (demoMode && !demoVisitorId) {
    return NextResponse.json(
      { error: "Demo session expired. Please restart the demo." },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    // Payment status must only be changed by verified payment processes.
    if (Object.prototype.hasOwnProperty.call(body, "paymentStatus")) {
      return NextResponse.json(
        {
          error:
            "Manual payment status updates are not permitted. Payment must be verified by the payment provider.",
        },
        { status: 403 },
      );
    }

    const status = body.status as OrderStatus | undefined;

    if (!status) {
      return NextResponse.json(
        { error: "Order status is required" },
        { status: 400 },
      );
    }

    if (!Object.values(OrderStatus).includes(status)) {
      return NextResponse.json(
        { error: "Invalid order status" },
        { status: 400 },
      );
    }

    const existingOrder = await prisma.order.findFirst({
      where: {
        id: param.id,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        status: true,
        paymentStatus: true,
        refundStatus: true,
        demoVisitorId: true,
        cancellationRequest: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (demoMode && existingOrder.demoVisitorId !== demoVisitorId) {
      return NextResponse.json(
        {
          error:
            "You cannot update this order because you did not place it during your demo session.",
        },
        { status: 403 },
      );
    }

    /*
     * ---------------------------------------------------------
     * VALIDATE STATUS TRANSITIONS
     * ---------------------------------------------------------
     */

    if (status && status !== existingOrder.status) {
      const fulfillmentStatuses: OrderStatus[] = [
        OrderStatus.PROCESSING,
        OrderStatus.SHIPPED,
        OrderStatus.OUT_FOR_DELIVERY,
        OrderStatus.DELIVERED,
      ];

      if (
        fulfillmentStatuses.includes(status) &&
        existingOrder.paymentStatus !== PaymentStatus.PAID
      ) {
        return NextResponse.json(
          {
            error:
              "This order cannot enter fulfillment until payment has been successfully confirmed.",
          },
          { status: 400 },
        );
      }

      if (status === OrderStatus.DELIVERED) {
        if (existingOrder.paymentStatus !== PaymentStatus.PAID) {
          return NextResponse.json(
            {
              error:
                "Only orders with successful payment can be marked as delivered",
            },
            { status: 400 },
          );
        }

        if (
          existingOrder.status !== OrderStatus.PROCESSING &&
          existingOrder.status !== OrderStatus.SHIPPED &&
          existingOrder.status !== OrderStatus.OUT_FOR_DELIVERY
        ) {
          return NextResponse.json(
            {
              error:
                "Only processing, shipped, or out-for-delivery orders can be marked as delivered",
            },
            { status: 400 },
          );
        }
      }

      if (status === OrderStatus.CANCELLED) {
        if (
          existingOrder.paymentStatus === PaymentStatus.PAID &&
          (existingOrder.refundStatus !== RefundStatus.REFUNDED ||
            existingOrder.cancellationRequest?.status !== "COMPLETED")
        ) {
          return NextResponse.json(
            {
              error:
                "This paid order cannot be cancelled until its refund has been successfully completed.",
            },
            { status: 400 },
          );
        }

        if (
          existingOrder.status === OrderStatus.SHIPPED ||
          existingOrder.status === OrderStatus.OUT_FOR_DELIVERY ||
          existingOrder.status === OrderStatus.DELIVERED
        ) {
          return NextResponse.json(
            {
              error: "Shipped or delivered orders cannot be cancelled",
            },
            { status: 400 },
          );
        }

        if (existingOrder.status === OrderStatus.CANCELLED) {
          return NextResponse.json(
            {
              error: "This order is already cancelled",
            },
            { status: 400 },
          );
        }
      }

      if (existingOrder.status === OrderStatus.DELIVERED) {
        return NextResponse.json(
          {
            error: "Delivered orders cannot have their status changed",
          },
          { status: 400 },
        );
      }

      if (existingOrder.status === OrderStatus.CANCELLED) {
        return NextResponse.json(
          {
            error: "Cancelled orders cannot have their status changed",
          },
          { status: 400 },
        );
      }
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updateData: {
        status: OrderStatus;
      } = {
        status,
      };

      let updated;

      if (status && status !== existingOrder.status) {
        const statusUpdate = await tx.order.updateMany({
          where: {
            id: existingOrder.id,
            tenantId: tenant.id,
            ...(demoMode ? { demoVisitorId } : {}),
            status: existingOrder.status,
            paymentStatus: existingOrder.paymentStatus,
            refundStatus: existingOrder.refundStatus,
          },
          data: updateData,
        });

        if (statusUpdate.count === 0) {
          return null;
        }

        updated = await tx.order.findFirst({
          where: {
            id: existingOrder.id,
            tenantId: tenant.id,
            ...(demoMode ? { demoVisitorId } : {}),
          },
        });

        if (!updated) {
          throw new Error("Updated order could not be found");
        }

        const trackingDetails = getTrackingDetails(status);

        await tx.orderTrackingEvent.create({
          data: {
            orderId: existingOrder.id,
            tenantId: tenant.id,
            type: TrackingEventType.STATUS_CHANGE,
            status,
            title: trackingDetails.title,
            description: trackingDetails.description,
          },
        });
      } else {
        const statusUpdate = await tx.order.updateMany({
          where: {
            id: existingOrder.id,
            tenantId: tenant.id,
            ...(demoMode ? { demoVisitorId } : {}),
          },
          data: updateData,
        });

        if (statusUpdate.count === 0) {
          return null;
        }

        updated = await tx.order.findFirst({
          where: {
            id: existingOrder.id,
            tenantId: tenant.id,
            ...(demoMode ? { demoVisitorId } : {}),
          },
        });

        if (!updated) {
          throw new Error("Updated order could not be found");
        }
      }

      return updated;
    });

    if (!updatedOrder) {
      return NextResponse.json(
        {
          error:
            "This order changed while you were updating it. Refresh the order and try again.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(updatedOrder);
  } catch (error) {
    console.error("ORDER STATUS UPDATE ERROR:", error);

    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 },
    );
  }
}
