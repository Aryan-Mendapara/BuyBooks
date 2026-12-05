import { Image } from "../Models/imagesModels.js";
import cloudinary from "../Config/cloudinary.js";
import { uploadToCloudinary } from "../Middleware/cloudinaryMiddleware.js";

const createBooks = async (req, res) => {
  try {
    // Check image
    if (!req.file) {
      return res.status(400).json({
        message: "No image uploaded",
      });
    }

    const {
      title,
      author,
      Publisher,
      originalPrice,
      discount,
      category,
    } = req.body;

    // Validate required fields
    if (!title || originalPrice === undefined || originalPrice === "" ||
        discount === undefined || discount === "" || !category) {
      return res.status(400).json({
        message: "Title, original price, discount, and category are required",
      });
    }

    const normalizedOriginalPrice = Number(originalPrice || 0);
    const normalizedDiscount = Number(discount || 0);
    if (
      !Number.isFinite(normalizedOriginalPrice) ||
      normalizedOriginalPrice < 0 ||
      !Number.isFinite(normalizedDiscount) ||
      normalizedDiscount < 0 ||
      normalizedDiscount > 100
    ) {
      return res.status(400).json({
        message: "Original price must be non-negative and discount must be between 0 and 100",
      });
    }

    const sellingPrice = Math.round(
      normalizedOriginalPrice * (1 - normalizedDiscount / 100) * 100
    ) / 100;

    // Upload image to Cloudinary
    const cloudinaryResult = await uploadToCloudinary(
      req.file.buffer
    );

    // Save book in MongoDB
    const newBook = new Image({
      title,
      author,
      Publisher,
      price: sellingPrice,
      originalPrice: normalizedOriginalPrice,
      discount: normalizedDiscount,
      category,
      image: cloudinaryResult.secure_url
    });

    await newBook.save();

    return res.status(201).json({
      message: "Book created successfully",
      newBook,
    });
  } catch (error) {
    console.error("Create Book Error:", error);

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

const getBooks = async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = {};

    if (category) query.category = category;

    if (search?.trim()) {
      const searchText = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { title: { $regex: searchText, $options: "i" } },
        { author: { $regex: searchText, $options: "i" } },
        { Publisher: { $regex: searchText, $options: "i" } },
      ];
    }

    const books = await Image.find(query).sort({ createdAt: -1 });
    res.status(200).json({ message: "Books fetched successfully", books });
  } catch (error) {
    console.error("Get Books Error:", error);
    res.status(500).json({ message: "Failed to get books" });
  }
};

const deleteBooks = async (req, res) => {
  try {
    const book = await Image.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    if (book.image?.includes("/uploads/")) {
      const fileName = path.basename(new URL(book.image).pathname);
      const filePath = path.join(process.cwd(), "uploads", fileName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    res.status(200).json({ message: "Book deleted successfully" });
  } catch (error) {
    console.error("Delete Books Error:", error);
    res.status(500).json({ message: "Failed to delete book", error: error.message });
  }
};


export { createBooks, getBooks, deleteBooks };
