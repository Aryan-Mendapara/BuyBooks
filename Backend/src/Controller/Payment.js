import crypto from "node:crypto";
import { Payment } from "../Models/Payment.js";

const createPayment = async (req, res) => {
  try {
    const {
      amount,
      paymentMethod = "Demo Payment",
      items = [],
      shippingAddress = null,
      subtotal = 0,
      shippingCharge = 0,
      giftWrapCharge = 0,
      codCharge = 0
    } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ message: "Valid amount is required" });
    }

    const payment = await Payment.create({
      orderId: `BB${Date.now()}`,
      transactionId: `TXN${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
      amount: Number(amount),
      paymentMethod,
      status: paymentMethod === "Cash on Delivery" ? "Processing" : "Pending",
      paymentStatus: "Pending",
      items,
      shippingAddress,
      subtotal: Number(subtotal),
      shippingCharge: Number(shippingCharge),
      giftWrapCharge: Number(giftWrapCharge),
      codCharge: Number(codCharge)
    });

    res.status(201).json({
      message: "Demo payment order created",
      payment
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to create payment", error: error.message });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const { orderId, status = "success" } = req.body;
    const payment = await Payment.findOneAndUpdate(
      { orderId },
      {
        status: status === "failed" ? "Cancelled" : "Processing",
        paymentStatus: status === "failed" ? "Failed" : "Paid"
      },
      { new: true }
    );

    if (!payment) {
      return res.status(404).json({ message: "Payment order not found" });
    }

    res.status(200).json({ message: "Payment verified", payment });
  } catch (error) {
    res.status(500).json({ message: "Failed to verify payment", error: error.message });
  }
};

const getPayments = async (req, res) => {
  try {
    const payments = await Payment.find().sort({ createdAt: -1 });
    res.status(200).json({ count: payments.length, payments });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch payments", payments: [], count: 0 });
  }
};

export { createPayment, verifyPayment, getPayments };
