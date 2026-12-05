import mongoose from "mongoose";

const wishListSchema = new mongoose.Schema({
    bookId: {
        type: String,
        default: ""
    },
    image: {
        type: String,
        required: true
    },
    title: {
        type: String,
        required: true
    },
    author: {
        type: String,
        default: ""
    },
    Publisher: {
        type: String,
        default: ""
    },
    price: {
        type: Number,
        default: 0
    },
    originalPrice: {
        type: Number,
        default: 0
    },
    discount: {
        type: Number,
        default: 0
    }
});

const WishList = mongoose.model("WishList", wishListSchema);

export { WishList };