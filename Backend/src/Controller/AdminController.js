import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Image } from "../Models/imagesModels.js";
import Login from "../Models/Login.js";
import { Payment } from "../Models/Payment.js";
import { uploadToCloudinary } from "../Middleware/cloudinaryMiddleware.js";

export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    if (
      email !== process.env.ADMIN_EMAIL ||
      password !== process.env.ADMIN_PASSWORD
    ) {
      return res.status(401).json({
        message: "Invalid admin email or password",
      });
    }

    const jwtKey = process.env.JWT_KEY || process.env.JWT_SECRET;
    if (!jwtKey) {
      return res.status(500).json({ message: "JWT key is not configured" });
    }

    const token = jwt.sign(
      {
        email: process.env.ADMIN_EMAIL,
        role: "admin",
      },
      jwtKey,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      message: "Admin login successful",
      token,
      admin: {
        email: process.env.ADMIN_EMAIL,
        role: "admin",
      },
    });
  } catch (error) {
    console.error("Admin Login Error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export const getAdminDashboard = async (_req, res) => {
  try {
    const [books, customers, payments] = await Promise.all([
      Image.countDocuments(),
      Login.countDocuments(),
      Payment.find({}).sort({ createdAt: -1 }),
    ]);

    const successfulPayments = payments.filter(
      (payment) => payment.paymentStatus === "Paid"
    );
    const revenue = successfulPayments.reduce(
      (total, payment) => total + Number(payment.amount || 0),
      0
    );

    const statusCounts = {
      pending: payments.filter((payment) => payment.status === "Pending").length,
      processing: payments.filter((payment) => payment.status === "Processing")
        .length,
      shipped: payments.filter((payment) => payment.status === "Shipped").length,
      delivered: payments.filter((payment) => payment.status === "Delivered")
        .length,
      cancelled: payments.filter((payment) => payment.status === "Cancelled")
        .length,
      paid: successfulPayments.length,
      failed: payments.filter((payment) => payment.paymentStatus === "Failed")
        .length,
    };

    return res.status(200).json({
      stats: { books, customers, orders: payments.length, revenue },
      statusCounts,
      payments,
    });
  } catch (error) {
    console.error("Admin Dashboard Error:", error);
    return res.status(500).json({ message: "Failed to load dashboard" });
  }
};

export const getAdminBooks = async (req, res) => {
  try {
    const search = req.query.search?.trim();
    const query = search
      ? {
          $or: [
            { title: new RegExp(search, "i") },
            { author: new RegExp(search, "i") },
          ],
        }
      : {};
    const books = await Image.find(query).sort({ createdAt: -1 });
    return res.status(200).json({ books });
  } catch (error) {
    console.error("Admin Books Error:", error);
    return res.status(500).json({ message: "Failed to load books" });
  }
};

export const getAdminBook = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid book ID" });
    }

    const book = await Image.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });
    return res.status(200).json({ book });
  } catch (error) {
    console.error("Admin Book Error:", error);
    return res.status(500).json({ message: "Failed to load book" });
  }
};

export const updateAdminBook = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid book ID" });
    }

    const { title, author, Publisher, originalPrice, discount, category } = req.body;
    if (!title?.trim() || originalPrice === undefined || originalPrice === "" ||
        discount === undefined || discount === "" || !category) {
      return res.status(400).json({
        message: "Title, original price, discount, and category are required",
      });
    }

    const normalizedOriginalPrice = Number(originalPrice);
    const normalizedDiscount = Number(discount);
    if (!Number.isFinite(normalizedOriginalPrice) || normalizedOriginalPrice < 0 ||
        !Number.isFinite(normalizedDiscount) || normalizedDiscount < 0 ||
        normalizedDiscount > 100) {
      return res.status(400).json({
        message: "Original price must be non-negative and discount must be between 0 and 100",
      });
    }

    const book = await Image.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    book.title = title.trim();
    book.author = author?.trim() || "";
    book.Publisher = Publisher?.trim() || "";
    book.originalPrice = normalizedOriginalPrice;
    book.discount = normalizedDiscount;
    book.price = Math.round(
      normalizedOriginalPrice * (1 - normalizedDiscount / 100) * 100
    ) / 100;
    book.category = category;
    if (req.file) {
      const cloudinaryResult = await uploadToCloudinary(req.file.buffer);
      book.image = cloudinaryResult.secure_url;
    }

    await book.save();
    return res.status(200).json({ message: "Book updated successfully", book });
  } catch (error) {
    console.error("Update Admin Book Error:", error);
    return res.status(500).json({ message: "Failed to update book" });
  }
};

export const deleteAdminBook = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid book ID" });
    }

    const book = await Image.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });
    return res.status(200).json({ message: "Book deleted successfully" });
  } catch (error) {
    console.error("Delete Admin Book Error:", error);
    return res.status(500).json({ message: "Failed to delete book" });
  }
};

export const getAdminCustomers = async (_req, res) => {
  try {
    const customers = await Login.find()
      .select("email mobileno isVerified")
      .sort({ _id: -1 });
    return res.status(200).json({ customers });
  } catch (error) {
    console.error("Admin Customers Error:", error);
    return res.status(500).json({ message: "Failed to load customers" });
  }
};
