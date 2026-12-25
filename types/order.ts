import { OrderStatus, PaymentStatus } from "@prisma/client";

export type Order = {
  id: string;
  createdAt: Date;
  total: number;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  itemsCount: number;
  customer: { name: string; email: string } | null;

  // Whether the current admin/demo visitor owns this order
  canManage?: boolean;
};

export type Action =
  | {
      type: "status";
      value: OrderStatus;
    }
  | {
      type: "payment";
      value: PaymentStatus;
    };
