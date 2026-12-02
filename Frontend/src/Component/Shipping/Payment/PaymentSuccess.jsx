import React from "react";
import { FiCheckCircle } from "react-icons/fi";
import { useLocation, useNavigate } from "react-router-dom";

function PaymentSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const payment = location.state?.payment;

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-green-200 bg-white p-8 text-center shadow-lg">
        <FiCheckCircle className="mx-auto text-6xl text-green-600" />
        <h1 className="mt-4 text-2xl font-bold text-gray-900">Payment Successful</h1>
        <p className="mt-2 text-gray-600">Your demo order has been placed successfully.</p>
        {payment && (
          <div className="mt-5 rounded-lg bg-gray-50 p-4 text-left text-sm text-gray-700">
            <p><strong>Order ID:</strong> {payment.orderId}</p>
            <p className="mt-1"><strong>Transaction ID:</strong> {payment.transactionId}</p>
            <p className="mt-1"><strong>Amount:</strong> ₹{payment.amount}</p>
            <p className="mt-1"><strong>Method:</strong> {payment.paymentMethod}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-6 rounded-md bg-orange-500 px-6 py-3 font-semibold text-white hover:bg-orange-600"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  );
}

export default PaymentSuccess;
