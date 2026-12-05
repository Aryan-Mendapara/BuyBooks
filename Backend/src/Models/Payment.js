import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    transactionId: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    status: { type: String, enum: ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"], default: "Pending" },
    paymentStatus: { type: String, enum: ["Pending", "Paid", "Failed", "Refunded"], default: "Pending" },
    items: { type: Array, default: [] },
    shippingAddress: { type: mongoose.Schema.Types.Mixed, default: null },
    subtotal: { type: Number, default: 0 },
    shippingCharge: { type: Number, default: 0 },
    giftWrapCharge: { type: Number, default: 0 },
    codCharge: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const Payment = mongoose.model("Payment", paymentSchema);
export { Payment };
