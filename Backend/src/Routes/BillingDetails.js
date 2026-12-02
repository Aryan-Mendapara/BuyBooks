import express from "express";
const details = express.Router();
import uploads from "../Middleware/multerStorage.js";
import { addBooks, getBooks, deleteBooks } from "../Controller/BillingDetails.js";
import { BillingDetails } from "../Models/BillingDetails.js";

details.post('/import',uploads.single('image'),addBooks);
details.get('/get', getBooks);
details.delete('/delete/:id', deleteBooks);
details.delete('/clear', async (req, res) => {
  try {
    await BillingDetails.deleteMany({});
    res.status(200).json({ message: 'Cart cleared successfully', count: 0 });
  } catch (error) {
    res.status(500).json({ message: 'Failed to clear cart' });
  }
});

export default details;