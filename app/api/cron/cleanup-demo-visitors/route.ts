import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/utils/prisma";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (process.env.DEMO_MODE !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error("CRON_SECRET is not configured.");
    return NextResponse.json(
      { error: "Cron configuration error" },
      { status: 500 },
    );
  }

  if (req.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const expiredVisitors = await prisma.demoVisitor.findMany({
      where: { expiresAt: { lte: new Date() } },
      select: { id: true },
      orderBy: { expiresAt: "asc" },
      take: 25,
    });

    let deleted = 0;
    let failed = 0;

    for (const visitor of expiredVisitors) {
      try {
        await prisma.$transaction(
          async (tx) => {
            const visitorId = visitor.id;

            const [users, orders, products, categories, coupons] =
              await Promise.all([
                tx.user.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.order.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.product.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.category.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.coupon.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
              ]);

            const userIds = users.map((item) => item.id);
            const orderIds = orders.map((item) => item.id);
            const productIds = products.map((item) => item.id);
            const categoryIds = categories.map((item) => item.id);
            const couponIds = coupons.map((item) => item.id);

            const [shippingZones, shippingMethods, shippingRates] =
              await Promise.all([
                tx.shippingZone.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.shippingMethod.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
                tx.shippingRate.findMany({
                  where: { demoVisitorId: visitorId },
                  select: { id: true },
                }),
              ]);

            const shippingZoneIds = shippingZones.map((item) => item.id);
            const shippingMethodIds = shippingMethods.map((item) => item.id);
            const shippingRateIds = shippingRates.map((item) => item.id);

            // -------------------------------------------------
            // 1. SAFETY CHECKS
            // Abort rather than deleting records belonging to
            // baseline data or another visitor.
            // -------------------------------------------------

            if (productIds.length) {
              const [
                orderItems,
                productReviews,
                cartItems,
                wishlistItems,
                refundItems,
              ] = await Promise.all([
                tx.orderItem.findMany({
                  where: { productId: { in: productIds } },
                  select: {
                    order: {
                      select: { demoVisitorId: true },
                    },
                  },
                }),
                tx.review.findMany({
                  where: { productId: { in: productIds } },
                  select: { demoVisitorId: true },
                }),
                tx.cartItem.findMany({
                  where: { productId: { in: productIds } },
                  select: { demoVisitorId: true },
                }),
                tx.wishlistItem.findMany({
                  where: { productId: { in: productIds } },
                  select: { demoVisitorId: true },
                }),
                tx.refundItem.findMany({
                  where: { productId: { in: productIds } },
                  select: {
                    refundRequest: {
                      select: {
                        order: {
                          select: { demoVisitorId: true },
                        },
                      },
                    },
                  },
                }),
              ]);

              const hasExternalOrderItems = orderItems.some(
                (item) => item.order.demoVisitorId !== visitorId,
              );

              const hasExternalReviews = productReviews.some(
                (item) => item.demoVisitorId !== visitorId,
              );

              const hasExternalCartItems = cartItems.some(
                (item) => item.demoVisitorId !== visitorId,
              );

              const hasExternalWishlistItems = wishlistItems.some(
                (item) => item.demoVisitorId !== visitorId,
              );

              const hasExternalRefundItems = refundItems.some(
                (item) => item.refundRequest.order.demoVisitorId !== visitorId,
              );

              if (
                hasExternalOrderItems ||
                hasExternalReviews ||
                hasExternalCartItems ||
                hasExternalWishlistItems ||
                hasExternalRefundItems
              ) {
                throw new Error(
                  "Visitor products have references outside the visitor's data.",
                );
              }
            }

            // -------------------------------------------------
            // ADDITIONAL OWNERSHIP AND FOREIGN-KEY SAFEGUARDS
            // -------------------------------------------------

            const [addresses, storefrontSessions] = await Promise.all([
              tx.address.findMany({
                where: { demoVisitorId: visitorId },
                select: { id: true },
              }),
              tx.storefrontSession.findMany({
                where: { demoVisitorId: visitorId },
                select: { id: true },
              }),
            ]);

            const addressIds = addresses.map((item) => item.id);
            const storefrontSessionIds = storefrontSessions.map(
              (item) => item.id,
            );

            const userStorefrontSessions = userIds.length
              ? await tx.storefrontSession.findMany({
                  where: { userId: { in: userIds } },
                  select: {
                    id: true,
                    demoVisitorId: true,
                  },
                })
              : [];

            if (
              userStorefrontSessions.some(
                (session) => session.demoVisitorId !== visitorId,
              )
            ) {
              throw new Error(
                "Visitor-owned users have storefront sessions outside their visitor data.",
              );
            }

            const allStorefrontSessionIds = [
              ...new Set([
                ...storefrontSessionIds,
                ...userStorefrontSessions.map((session) => session.id),
              ]),
            ];

            // A visitor-owned user must not own orders outside this visitor.
            if (userIds.length) {
              const userOrders = await tx.order.findMany({
                where: { userId: { in: userIds } },
                select: { demoVisitorId: true },
              });

              if (
                userOrders.some((order) => order.demoVisitorId !== visitorId)
              ) {
                throw new Error(
                  "Visitor-owned users are referenced by orders outside the visitor's data.",
                );
              }

              // Do not delete products belonging to another owner
              // merely because their creator account is being deleted.
              const createdProducts = await tx.product.findMany({
                where: { createdById: { in: userIds } },
                select: { demoVisitorId: true },
              });

              if (
                createdProducts.some(
                  (product) => product.demoVisitorId !== visitorId,
                )
              ) {
                throw new Error(
                  "Visitor-owned users created products outside their visitor data.",
                );
              }
            }

            // A visitor address must not be used by another visitor's order.
            if (addressIds.length) {
              const addressOrders = await tx.order.findMany({
                where: { shippingAddressId: { in: addressIds } },
                select: { demoVisitorId: true },
              });

              if (
                addressOrders.some((order) => order.demoVisitorId !== visitorId)
              ) {
                throw new Error(
                  "Visitor addresses are referenced by external orders.",
                );
              }
            }

            // A visitor storefront session must not be used by another order.
            if (storefrontSessionIds.length) {
              const sessionOrders = await tx.order.findMany({
                where: {
                  storefrontSessionId: { in: storefrontSessionIds },
                },
                select: { demoVisitorId: true },
              });

              if (
                sessionOrders.some((order) => order.demoVisitorId !== visitorId)
              ) {
                throw new Error(
                  "Visitor storefront sessions are referenced by external orders.",
                );
              }
            }

            if (categoryIds.length) {
              const externalCategoryProducts = await tx.product.findMany({
                where: {
                  categoryId: { in: categoryIds },
                },
                select: { demoVisitorId: true },
              });

              if (
                externalCategoryProducts.some(
                  (item) => item.demoVisitorId !== visitorId,
                )
              ) {
                throw new Error(
                  "Visitor categories are referenced by external products.",
                );
              }
            }

            if (couponIds.length) {
              const externalCouponOrders = await tx.orderCoupon.findMany({
                where: {
                  couponId: { in: couponIds },
                },
                select: {
                  order: {
                    select: { demoVisitorId: true },
                  },
                },
              });

              if (
                externalCouponOrders.some(
                  (item) => item.order.demoVisitorId !== visitorId,
                )
              ) {
                throw new Error(
                  "Visitor coupons are referenced by external orders.",
                );
              }
            }

            // A visitor-owned zone must not contain shipping methods or rates
            // belonging to another visitor or baseline data.
            if (shippingZoneIds.length) {
              const [externalMethods, externalRates] = await Promise.all([
                tx.shippingMethod.findMany({
                  where: {
                    zoneId: { in: shippingZoneIds },
                    OR: [
                      { demoVisitorId: null },
                      { demoVisitorId: { not: visitorId } },
                    ],
                  },
                  select: { id: true },
                }),
                tx.shippingRate.findMany({
                  where: {
                    zoneId: { in: shippingZoneIds },
                    OR: [
                      { demoVisitorId: null },
                      { demoVisitorId: { not: visitorId } },
                    ],
                  },
                  select: { id: true },
                }),
              ]);

              if (externalMethods.length || externalRates.length) {
                throw new Error(
                  "Visitor shipping zones contain shipping records belonging to other data.",
                );
              }
            }

            // A visitor-owned method must not contain rates belonging
            // to another visitor or baseline data.
            if (shippingMethodIds.length) {
              const externalRates = await tx.shippingRate.findMany({
                where: {
                  methodId: { in: shippingMethodIds },
                  demoVisitorId: { not: visitorId },
                },
                select: { id: true },
              });

              if (externalRates.length) {
                throw new Error(
                  "Visitor shipping methods contain rates belonging to other data.",
                );
              }

              // A visitor-owned shipping method must not be referenced
              // by orders belonging to another visitor or baseline data.
              const externalOrders = await tx.shippingMethod.findMany({
                where: {
                  id: { in: shippingMethodIds },
                  order: {
                    some: {
                      demoVisitorId: { not: visitorId },
                    },
                  },
                },
                select: { id: true },
              });

              if (externalOrders.length) {
                throw new Error(
                  "Visitor shipping methods are referenced by external orders.",
                );
              }
            }

            // -------------------------------------------------
            // 2. COLLECT REVIEWS AND REFUNDS
            // -------------------------------------------------

            const reviews = await tx.review.findMany({
              where: {
                OR: [
                  { demoVisitorId: visitorId },
                  ...(orderIds.length ? [{ orderId: { in: orderIds } }] : []),
                ],
              },
              select: {
                id: true,
                demoVisitorId: true,
              },
            });

            if (reviews.some((review) => review.demoVisitorId !== visitorId)) {
              throw new Error(
                "Visitor orders have reviews belonging to external visitors.",
              );
            }

            const reviewIds = reviews.map((item) => item.id);

            const refunds = await tx.refundRequest.findMany({
              where: {
                OR: [
                  ...(orderIds.length ? [{ orderId: { in: orderIds } }] : []),
                  ...(userIds.length ? [{ userId: { in: userIds } }] : []),
                ],
              },
              select: {
                id: true,
                order: {
                  select: {
                    demoVisitorId: true,
                  },
                },
              },
            });

            if (
              refunds.some((refund) => refund.order.demoVisitorId !== visitorId)
            ) {
              throw new Error(
                "Visitor refund requests reference orders outside the visitor's data.",
              );
            }

            const refundIds = refunds.map((item) => item.id);

            // -------------------------------------------------
            // 3. DELETE REVIEW DEPENDENCIES
            // -------------------------------------------------

            if (reviewIds.length) {
              await tx.reviewModerationHistory.deleteMany({
                where: { reviewId: { in: reviewIds } },
              });

              await tx.review.deleteMany({
                where: { id: { in: reviewIds } },
              });
            }

            // -------------------------------------------------
            // 4. DELETE REFUND DEPENDENCIES
            // These must be deleted before RefundRequest.
            // -------------------------------------------------

            if (refundIds.length) {
              await tx.refundRequest.updateMany({
                where: { id: { in: refundIds } },
                data: { cancellationRequestId: null },
              });

              await tx.refundItem.deleteMany({
                where: { refundRequestId: { in: refundIds } },
              });

              await tx.refundTransaction.deleteMany({
                where: { refundRequestId: { in: refundIds } },
              });

              await tx.refundTrackingEvent.deleteMany({
                where: { refundRequestId: { in: refundIds } },
              });

              await tx.refundRequest.deleteMany({
                where: { id: { in: refundIds } },
              });
            }

            // -------------------------------------------------
            // 5. DELETE ORDER DEPENDENCIES
            // -------------------------------------------------

            if (orderIds.length) {
              await tx.orderItem.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.orderCoupon.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.paymentFinalization.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.orderStatusHistory.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.orderTrackingEvent.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.cancellationRequest.deleteMany({
                where: { orderId: { in: orderIds } },
              });

              await tx.order.deleteMany({
                where: { id: { in: orderIds } },
              });
            }

            await tx.cartItem.deleteMany({
              where: {
                OR: [
                  { demoVisitorId: visitorId },
                  ...(userIds.length ? [{ userId: { in: userIds } }] : []),
                ],
              },
            });

            await tx.wishlistItem.deleteMany({
              where: {
                OR: [
                  { demoVisitorId: visitorId },
                  ...(userIds.length ? [{ userId: { in: userIds } }] : []),
                ],
              },
            });

            // -------------------------------------------------
            // 6. DELETE PRODUCT DEPENDENCIES
            // -------------------------------------------------

            if (productIds.length) {
              await tx.inventoryLog.deleteMany({
                where: { productId: { in: productIds } },
              });

              await tx.refundItem.deleteMany({
                where: { productId: { in: productIds } },
              });

              await tx.productVariant.deleteMany({
                where: { productId: { in: productIds } },
              });

              await tx.product.deleteMany({
                where: { demoVisitorId: visitorId },
              });
            }

            // -------------------------------------------------
            // DELETE VISITOR SHIPPING CONFIGURATION
            // Orders have already been deleted.
            // Delete children before parents.
            // -------------------------------------------------

            await tx.shippingRate.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.shippingMethod.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.shippingZone.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            // -------------------------------------------------
            // 7. DELETE VISITOR SESSIONS AND USERS
            // -------------------------------------------------

            if (userIds.length) {
              const userReviews = await tx.review.findMany({
                where: { userId: { in: userIds } },
                select: { demoVisitorId: true },
              });

              if (
                userReviews.some((review) => review.demoVisitorId !== visitorId)
              ) {
                throw new Error(
                  "Visitor-owned users have reviews outside their visitor data.",
                );
              }

              await tx.session.deleteMany({
                where: { userId: { in: userIds } },
              });
            }

            await tx.storefrontSession.deleteMany({
              where: {
                id: { in: allStorefrontSessionIds },
              },
            });
            await tx.address.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.user.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            // Remove notifications and notification settings
            // belonging to visitor-created admin accounts.
            if (userIds.length) {
              await tx.adminNotification.deleteMany({
                where: { adminId: { in: userIds } },
              });

              await tx.adminNotificationSettings.deleteMany({
                where: { adminId: { in: userIds } },
              });
            }

            // -------------------------------------------------
            // 8. DELETE REMAINING VISITOR-OWNED DATA
            // -------------------------------------------------

            await tx.category.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.coupon.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.newsletter.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.contact.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            await tx.fAQ.deleteMany({
              where: { demoVisitorId: visitorId },
            });

            // Delete the visitor record last.
            await tx.demoVisitor.delete({
              where: { id: visitorId },
            });
          },
          {
            maxWait: 10_000,
            timeout: 60_000,
          },
        );

        deleted++;
      } catch (error) {
        failed++;

        console.error(`Demo visitor cleanup failed for ${visitor.id}:`, error);
      }
    }

    return NextResponse.json(
      {
        success: failed === 0,
        expiredFound: expiredVisitors.length,
        visitorsDeleted: deleted,
        visitorsFailed: failed,
        message:
          failed > 0
            ? "Some expired demo visitors could not be cleaned up. Check server logs."
            : "Demo visitor cleanup completed.",
      },
      {
        status: failed > 0 ? 500 : 200,
      },
    );
  } catch (error) {
    console.error("Demo visitor cleanup cron failed:", error);

    return NextResponse.json(
      { error: "Demo visitor cleanup failed." },
      { status: 500 },
    );
  }
}
