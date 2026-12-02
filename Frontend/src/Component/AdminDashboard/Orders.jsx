import { useEffect, useState } from "react";
import { FiClock, FiPackage, FiShoppingBag, FiTruck, FiXCircle, FiCheckCircle } from "react-icons/fi";

function Orders({ stats, payments = [], statusCounts = {} }) {
  const [localPayments, setLocalPayments] = useState(payments);
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 20;
  const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
  const orderStates = [
    ["Pending", statusCounts.pending || 0, FiClock, "bg-orange-100 text-orange-700"],
    ["Processing", statusCounts.processing || 0, FiPackage, "bg-blue-100 text-blue-700"],
    ["Shipped", statusCounts.shipped || 0, FiTruck, "bg-purple-100 text-purple-700"],
    ["Delivered", statusCounts.delivered || 0, FiCheckCircle, "bg-green-100 text-green-700"],
    ["Cancelled", statusCounts.cancelled || 0, FiXCircle, "bg-red-100 text-red-700"],
  ];

  useEffect(() => {
    setLocalPayments(payments);
  }, [payments]);

  const totalPages = Math.max(1, Math.ceil(localPayments.length / recordsPerPage));
  const pageStart = (currentPage - 1) * recordsPerPage;
  const paginatedPayments = localPayments.slice(pageStart, pageStart + recordsPerPage);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        const response = await fetch(`${backendUrl}/books/payment?page=${currentPage}&limit=${recordsPerPage}`, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
          },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Failed to fetch payments");

        setLocalPayments(data.payments);
      } catch (error) {
        alert(error.message);
      }
    };

    fetchPayments();
  }, [backendUrl, currentPage, recordsPerPage]);

  const updateStatus = async (orderId, status) => {
    try {
      const response = await fetch(`${backendUrl}/books/payment/status/${encodeURIComponent(orderId)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to update order status");

      // Optimistically update the local state
      setLocalPayments((current) =>
        current.map((item) =>
          item.orderId === orderId ? { ...item, status: data.payment.status } : item
        )
      );
    } catch (error) {
      alert(error.message);
    }
  };

  const updatePaymentStatus = async (orderId, paymentStatus) => {
    try {
      const response = await fetch(`${backendUrl}/books/payment/payment-status/${encodeURIComponent(orderId)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken")}`,
        },
        body: JSON.stringify({ paymentStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to update payment status");

      setLocalPayments((current) =>
        current.map((item) =>
          item.orderId === orderId ? { ...item, paymentStatus: data.payment.paymentStatus } : item
        )
      );
    } catch (error) {
      alert(error.message);
    }
  };

  return <div>
    <div className="mb-7"><p className="text-[10px] font-bold tracking-[2px] text-orange-600">ORDER MANAGEMENT</p><h2 className="font-serif text-4xl font-bold">Orders</h2><p className="mt-2 text-sm text-gray-500">Track and manage customer orders from one place.</p></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{orderStates.map(([label, value, Icon, color]) => <div key={label} className="rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-5"><span className={`mb-5 grid h-10 w-10 place-items-center rounded-lg ${color}`}><Icon /></span><p className="text-sm text-gray-500">{label}</p><strong className="mt-1 block text-3xl font-bold">{value}</strong></div>)}</div>
    {localPayments.length === 0 ? (
      <div className="mt-5 rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-8 text-center"><FiShoppingBag className="mx-auto mb-3 text-4xl text-orange-500" /><h3 className="font-serif text-2xl font-bold">No orders yet</h3><p className="mt-2 text-sm text-gray-500">Total orders currently: {stats.orders}.</p></div>
    ) : (
      <div className="mt-5 overflow-x-auto rounded-xl border border-[#e5dfd8] bg-[#fffdf9]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#e5dfd8] bg-[#fff8f1]"><tr><th className="p-4">Order ID</th><th className="p-4">Items</th><th className="p-4">Date</th><th className="p-4">Amount</th><th className="p-4">Payment Status</th><th className="p-4">Order Status</th></tr></thead>
          <tbody>{paginatedPayments.map((payment) => <tr key={payment._id} className="border-b border-[#eee8e1] align-top"><td className="p-4 font-semibold">{payment.orderId}</td><td className="min-w-52 p-4">{Array.isArray(payment.items) && payment.items.length > 0 ? <div className="space-y-2">{payment.items.map((item, index) => <div key={item._id || `${item.Product || item.title || "item"}-${index}`}><p className="font-medium">{item.Product || item.title || "Book"} <span className="text-gray-500">× {item.Qty || item.quantity || 1}</span></p>{item.Description && <p className="text-xs text-gray-500">{item.Description}</p>}</div>)}</div> : <span className="text-gray-500">Item details unavailable</span>}</td><td className="whitespace-nowrap p-4">{new Date(payment.createdAt).toLocaleString("en-IN")}</td><td className="whitespace-nowrap p-4">₹{Number(payment.amount || 0).toLocaleString("en-IN")}</td><td className="p-4"><select aria-label={`Payment status for ${payment.orderId}`} value={payment.paymentStatus || "Pending"} onChange={(event) => updatePaymentStatus(payment.orderId, event.target.value)} className="rounded border border-gray-300 px-2 py-1"><option>Pending</option><option>Paid</option><option>Failed</option><option>Refunded</option></select></td><td className="p-4"><select aria-label={`Order status for ${payment.orderId}`} value={payment.status} onChange={(event) => updateStatus(payment.orderId, event.target.value)} className="rounded border border-gray-300 px-2 py-1"><option>Pending</option><option>Processing</option><option>Shipped</option><option>Delivered</option><option>Cancelled</option></select></td></tr>)}</tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5dfd8] px-4 py-4">
          <p className="text-sm text-gray-500">
            Showing {localPayments.length === 0 ? 0 : pageStart + 1}–{Math.min(pageStart + recordsPerPage, localPayments.length)} of {localPayments.length} orders
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="rounded border border-[#d7d0c8] px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm font-semibold">Page {currentPage} of {totalPages}</span>
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage === totalPages}
              className="rounded border border-[#d7d0c8] px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    )}
  </div>;
}

export default Orders;
