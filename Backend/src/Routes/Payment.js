import express from "express";
import { createPayment, verifyPayment, getPayments } from "../Controller/Payment.js";
import { Payment } from "../Models/Payment.js";

const payment = express.Router();

const broadcastStatusCounts = async (req) => {
  const [statusCounts] = await Payment.aggregate([
    {
      $group: {
        _id: null,
        pending: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } },
        processing: { $sum: { $cond: [{ $eq: ["$status", "Processing"] }, 1, 0] } },
        shipped: { $sum: { $cond: [{ $eq: ["$status", "Shipped"] }, 1, 0] } },
        delivered: { $sum: { $cond: [{ $eq: ["$status", "Delivered"] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ["$status", "Cancelled"] }, 1, 0] } },
        paid: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, 1, 0] } },
        failed: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Failed"] }, 1, 0] } },
      },
    },
    { $project: { _id: 0 } },
  ]);

  req.app.get("io")?.emit("orderStatusCountsUpdated", statusCounts ?? {
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    paid: 0,
    failed: 0,
  });
};

payment.post("/create", createPayment);
payment.post("/verify", verifyPayment);
payment.put("/status/:orderId", async (req, res) => {
  try {
    const allowedStatuses = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
    const status = typeof req.body?.status === "string" ? req.body.status.trim() : "";

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status",
        allowedStatuses
      });
    }

    const payment = await Payment.findOneAndUpdate(
      { orderId: req.params.orderId },
      { status },
      { new: true }
    );

    if (!payment) return res.status(404).json({ message: "Order not found" });

    await broadcastStatusCounts(req);

    res.status(200).json({ message: "Order status updated", payment });
  } catch (error) {
    res.status(500).json({ message: "Failed to update order status", error: error.message });
  }
});
payment.put("/payment-status/:orderId", async (req, res) => {
  try {
    const allowedStatuses = ["Pending", "Paid", "Failed", "Refunded"];
    const paymentStatus = typeof req.body?.paymentStatus === "string"
      ? req.body.paymentStatus.trim()
      : "";

    if (!allowedStatuses.includes(paymentStatus)) {
      return res.status(400).json({
        message: "Invalid payment status",
        allowedStatuses,
      });
    }

    const updatedPayment = await Payment.findOneAndUpdate(
      { orderId: req.params.orderId },
      { paymentStatus },
      { new: true }
    );

    if (!updatedPayment) return res.status(404).json({ message: "Order not found" });

    await broadcastStatusCounts(req);
    res.status(200).json({ message: "Payment status updated", payment: updatedPayment });
  } catch (error) {
    res.status(500).json({ message: "Failed to update payment status", error: error.message });
  }
});
payment.get("/", getPayments);
payment.get("/get", getPayments);

export default payment;
