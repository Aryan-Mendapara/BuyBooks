import axios from "axios";

const API = `${import.meta.env.VITE_BACKEND_URL}/books/payment`;

export const createDemoPayment = async (payload) => {
  const response = await axios.post(`${API}/create`, payload);
  return response.data;
};

export const verifyDemoPayment = async (payload) => {
  const response = await axios.post(`${API}/verify`, payload);
  return response.data;
};

export const getPayments = async () => {
  const response = await axios.get(`${API}/get`);
  return response.data;
};
