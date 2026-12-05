import mongoose from "mongoose";

const booksSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    author: {
        type: String,
    },
    Publisher: {
        type: String,
    },
    price: {
        type: Number,
        min: 0,
        required: true
    },
    originalPrice: {
        type: Number,
        min: 0,
        required: true
    },
    discount: {
        type: Number,
        min: 0,
        max: 100,
        required: true
    },
    image: {
        type: String,
    },
    category: {
        type: String,
        enum: ['bestseller', 'newarrival', 'school', 'fiction', 'children', 'games', 'higher', 'testprep', 'preorder'],
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
})

const Image = mongoose.model("Image", booksSchema);

export { Image };