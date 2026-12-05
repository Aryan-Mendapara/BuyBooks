import mongoose from "mongoose";
import { WishList } from "../Models/WishList.js";
import { Image } from "../Models/imagesModels.js";

const wishlistAdd = async (req, res) => {
    try {
        const { _id, bookId, image, title, author, Publisher, price, originalPrice, discount } = req.body;
        const newWish = new WishList({
            bookId: String(bookId || _id || ""),
            image,
            title,
            author: author || "",
            Publisher: Publisher || "",
            price: Number(price || 0),
            originalPrice: Number(originalPrice || 0),
            discount: Number(discount || 0)
        });
        await newWish.save();
        res.status(201).json({ message: 'WishList item added successfully', newWish });
    } catch (error) {
        console.error("❌ Error adding to wishlist:", error);
        res.status(500).json({ error: 'Failed to add wishlist item' });
    }
};

const wishlistGet = async (req, res) => {
    try {
        const wishes = await WishList.find();
        const catalogBooks = await Image.find({
            $or: [
                {
                    _id: {
                        $in: wishes
                            .map((wish) => wish.bookId)
                            .filter((bookId) => mongoose.isValidObjectId(bookId))
                    }
                },
                { image: { $in: wishes.map((wish) => wish.image).filter(Boolean) } }
            ]
        });
        const booksById = new Map(catalogBooks.map((book) => [String(book._id), book]));
        const booksByImage = new Map(catalogBooks.map((book) => [book.image, book]));
        const enrichedWishes = wishes.map((wish) => {
            const book = booksById.get(wish.bookId) || booksByImage.get(wish.image);
            if (!book) return wish;

            return {
                ...wish.toObject(),
                bookId: String(book._id),
                title: book.title,
                image: book.image,
                author: book.author || "",
                Publisher: book.Publisher || "",
                price: Number(book.price || 0),
                originalPrice: Number(book.originalPrice || 0),
                discount: Number(book.discount || 0)
            };
        });
        res.status(200).json({
            count: enrichedWishes.length,
            books: enrichedWishes
        });
    } catch (error) {
        console.error("❌ Error getting wishlist:", error);
        res.status(500).json({
            error: 'Failed to fetch wishlist items',
            count: 0,
            books: []
        });
    }
};

const wishlistDelete = async (req, res) => {
    try {
        const deletedWish = await WishList.findByIdAndDelete(req.params.id);
        if (!deletedWish) {
            return res.status(404).json({ error: 'Wishlist item not found' });
        }
        res.status(200).json({ message: 'Wishlist item deleted successfully', deletedWish});    
    } catch (error) {
        console.error("❌ Error deleting wishlist item:", error);
        res.status(500).json({ error: 'Failed to delete wishlist item' });
    }
}

export { wishlistAdd, wishlistGet, wishlistDelete };
