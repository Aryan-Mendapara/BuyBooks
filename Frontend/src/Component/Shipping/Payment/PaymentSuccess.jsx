import React, { useState } from "react";
import { FiCheckCircle, FiDownload, FiPrinter } from "react-icons/fi";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import logo from "../../../assets/img/logo.png";

const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const formatCustomerName = (address) => {
  const words = [address?.surName, address?.firstName, address?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim()
    .split(/\s+/);

  return words.filter((word, index) =>
    words.findIndex((candidate) => candidate.toLowerCase() === word.toLowerCase()) === index
  ).join(" ");
};

const formatPdfCurrency = (amount) => `INR ${Number(amount || 0).toLocaleString("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const loadImageData = async (imageUrl) => {
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error("Could not load the Book Bazaar logo for the invoice.");

  const imageBlob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not convert the Book Bazaar logo for the invoice."));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("Could not read the Book Bazaar logo."));
    reader.readAsDataURL(imageBlob);
  });
};

function PaymentSuccess() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isDownloading, setIsDownloading] = useState(false);
  const payment = location.state?.payment;
  const cartClearFailed = location.state?.cartClearFailed;
  const items = Array.isArray(payment?.items) ? payment.items : [];
  const shippingAddress = payment?.shippingAddress;
  const calculatedSubtotal = items.reduce((total, item) => {
    const quantity = Number(item.quantity || item.Qty || 1);
    return total + Number(item.OurPrice || 0) * quantity;
  }, 0);
  const subtotal = payment?.subtotal ?? calculatedSubtotal;
  const placedAt = payment?.createdAt ? new Date(payment.createdAt) : new Date();
  const isCashOnDelivery = payment?.paymentMethod === "Cash on Delivery";
  const customerName = formatCustomerName(shippingAddress);

  const downloadInvoicePdf = async () => {
    setIsDownloading(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const doc = new jsPDF();
      const logoData = await loadImageData(logo);
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      const rightEdge = pageWidth - margin;
      const cityLine = [
        shippingAddress?.city,
        shippingAddress?.state,
        shippingAddress?.zipcode,
      ].filter(Boolean).join(", ");
      const customerLines = [
        customerName || "Customer",
        shippingAddress?.address,
        cityLine,
        shippingAddress?.country,
        shippingAddress?.email,
        shippingAddress?.mobileno ? `+91 ${shippingAddress.mobileno}` : "",
      ].filter(Boolean);
      const paymentLines = [
        `Method: ${payment.paymentMethod}`,
        `Status: ${isCashOnDelivery ? "Due on delivery" : `${payment.paymentStatus} (Demo)`}`,
        !isCashOnDelivery && payment.transactionId ? `Transaction ID: ${payment.transactionId}` : "",
      ].filter(Boolean);

      doc.setProperties({
        title: `Book Bazaar Invoice ${payment.orderId}`,
        subject: "Book Bazaar order invoice",
      });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(35, 35, 35);
      doc.addImage(logoData, "PNG", margin, 12, 35, 12);
      doc.text("BOOK BAZAAR", margin + 40, 20);
      doc.setFontSize(20);
      doc.setTextColor(255, 107, 0);
      doc.text("INVOICE", rightEdge, 20, { align: "right" });
      doc.setDrawColor(255, 107, 0);
      doc.setLineWidth(0.8);
      doc.line(margin, 26, rightEdge, 26);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      doc.text(`Invoice No.: ${payment.orderId}`, rightEdge, 34, { align: "right" });
      doc.text(
        `Invoice Date: ${placedAt.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}`,
        rightEdge,
        40,
        { align: "right" }
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text("BILLED TO", margin, 52);
      doc.text("PAYMENT DETAILS", pageWidth / 2 + 5, 52);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(45, 45, 45);
      const wrappedCustomerLines = doc.splitTextToSize(customerLines.join("\n"), 82);
      const wrappedPaymentLines = doc.splitTextToSize(paymentLines.join("\n"), 82);
      doc.text(wrappedCustomerLines, margin, 58);
      doc.text(wrappedPaymentLines, pageWidth / 2 + 5, 58, { align: "right", maxWidth: 82 });

      autoTable(doc, {
        startY: Math.max(96, 58 + Math.max(wrappedCustomerLines.length, wrappedPaymentLines.length) * 5 + 8),
        margin: { left: margin, right: margin },
        head: [["Item description", "Qty", "Unit price", "Amount"]],
        body: items.length
          ? items.map((item) => {
              const quantity = Number(item.quantity || item.Qty || 1);
              const price = Number(item.OurPrice || 0);
              return [
                [item.Product || item.title || "Book", item.Description || ""].filter(Boolean).join("\n"),
                String(quantity),
                formatPdfCurrency(price),
                formatPdfCurrency(price * quantity),
              ];
            })
          : [["Item details unavailable", "", "", ""]],
        theme: "grid",
        styles: { font: "helvetica", fontSize: 8, cellPadding: 3, textColor: [45, 45, 45] },
        headStyles: { fillColor: [255, 107, 0], textColor: [255, 255, 255], fontStyle: "bold" },
        columnStyles: {
          0: { cellWidth: 86 },
          1: { cellWidth: 16, halign: "right" },
          2: { cellWidth: 38, halign: "right" },
          3: { cellWidth: 38, halign: "right" },
        },
      });

      const totalRows = [
        ["Subtotal", subtotal],
        ["Shipping", payment.shippingCharge],
        ...(Number(payment.giftWrapCharge) > 0 ? [["Gift wrapping", payment.giftWrapCharge]] : []),
        ...(Number(payment.codCharge) > 0 ? [["Cash on Delivery charge", payment.codCharge]] : []),
        ["Total", payment.amount],
      ];
      const totalsHeight = totalRows.length * 7 + 16;
      let totalsTop = doc.lastAutoTable.finalY + 10;
      if (totalsTop + totalsHeight > pageHeight - margin) {
        doc.addPage();
        totalsTop = margin;
      }

      totalRows.forEach(([label, amount], index) => {
        const y = totalsTop + index * 7;
        if (index === totalRows.length - 1) {
          doc.setDrawColor(170, 170, 170);
          doc.line(pageWidth - margin - 72, y - 4, rightEdge, y - 4);
        }
        doc.setFont("helvetica", index === totalRows.length - 1 ? "bold" : "normal");
        doc.setFontSize(index === totalRows.length - 1 ? 10 : 9);
        doc.setTextColor(45, 45, 45);
        doc.text(label, pageWidth - margin - 72, y);
        doc.text(formatPdfCurrency(amount), rightEdge, y, { align: "right" });
      });

      const footerY = totalsTop + totalRows.length * 7 + 5;
      if (footerY <= pageHeight - margin) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(110, 110, 110);
        doc.text("Thank you for shopping with Book Bazaar.", margin, footerY);
        doc.text("Demo checkout receipt. No real payment was processed.", margin, footerY + 5);
      }

      doc.save(`Book-Bazaar-Invoice-${payment.orderId}.pdf`);
      toast.success("Invoice PDF downloaded.");
    } catch (error) {
      console.error("Failed to download invoice PDF:", error);
      toast.error("Could not download the invoice. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-4xl">
        <section className="no-print mb-6 rounded-xl border border-green-200 bg-white p-6 text-center shadow">
          <FiCheckCircle className="mx-auto text-5xl text-green-600" />
          <h1 className="mt-3 text-2xl font-bold text-gray-900">Order Placed Successfully</h1>
          <p className="mt-2 text-gray-600">
            {isCashOnDelivery
              ? "Cash on Delivery selected. Please pay when your order arrives."
              : "Demo payment completed. No real payment was charged."}
          </p>
          {cartClearFailed && (
            <p role="status" className="mt-3 text-sm text-amber-700">
              Your order is placed, but the cart could not be cleared. Please remove its items manually.
            </p>
          )}
          {payment && (
            <p className="mt-4 text-sm text-gray-700">
              <strong>Order ID:</strong> {payment.orderId}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {payment && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-md bg-orange-500 px-5 py-3 font-semibold text-white hover:bg-orange-600"
              >
                <FiPrinter aria-hidden="true" />
                Print / Save Invoice
              </button>
            )}
            {payment && (
              <button
                type="button"
                onClick={downloadInvoicePdf}
                disabled={isDownloading}
                className="inline-flex items-center gap-2 rounded-md border border-orange-500 px-5 py-3 font-semibold text-orange-600 hover:bg-orange-50 disabled:cursor-wait disabled:opacity-60"
              >
                <FiDownload aria-hidden="true" />
                {isDownloading ? "Preparing PDF..." : "Download PDF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-md border border-gray-300 px-5 py-3 font-semibold text-gray-800 hover:bg-gray-100"
            >
              Continue Shopping
            </button>
          </div>
        </section>

        {payment ? (
          <article className="invoice-print-area overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
            <header className="flex flex-wrap items-center justify-between gap-6 border-b-2 border-orange-500 px-6 py-6 sm:px-9">
              <div className="flex items-center gap-4">
                <img src={logo} alt="Book Bazaar" className="h-14 w-24 object-contain" />
                <div>
                  <h2 className="text-xl font-bold tracking-wide text-gray-900">Book Bazaar</h2>
                  <p className="mt-1 text-sm text-gray-500">Order receipt</p>
                </div>
              </div>
              <div className="min-w-52 text-left sm:text-right">
                <h3 className="text-2xl font-bold uppercase tracking-wider text-orange-600">Invoice</h3>
                <p className="mt-2 text-sm text-gray-700">
                  <span className="font-semibold">Invoice No.</span> {payment.orderId}
                </p>
                <p className="mt-1 text-sm text-gray-700">
                  <span className="font-semibold">Invoice Date</span>{" "}
                  {placedAt.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
            </header>

            <section className="grid gap-6 border-b border-gray-200 px-6 py-6 sm:grid-cols-2 sm:px-9">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Billed to</h3>
                <p className="mt-2 font-semibold text-gray-900">{customerName || "Customer"}</p>
                {shippingAddress && (
                  <>
                    <p className="mt-1 text-sm text-gray-700">{shippingAddress.address}</p>
                    <p className="text-sm text-gray-700">
                      {[shippingAddress.city, shippingAddress.state, shippingAddress.zipcode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {shippingAddress.country && (
                      <p className="text-sm text-gray-700">{shippingAddress.country}</p>
                    )}
                    {shippingAddress.email && (
                      <p className="mt-1 text-sm text-gray-700">{shippingAddress.email}</p>
                    )}
                    {shippingAddress.mobileno && (
                      <p className="text-sm text-gray-700">+91 {shippingAddress.mobileno}</p>
                    )}
                  </>
                )}
              </div>
              <div className="sm:text-right">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Payment details</h3>
                <p className="mt-2 text-sm text-gray-700">
                  <span className="font-semibold">Method:</span> {payment.paymentMethod}
                </p>
                <p className="mt-1 text-sm text-gray-700">
                  <span className="font-semibold">Status:</span>{" "}
                  {isCashOnDelivery ? "Due on delivery" : `${payment.paymentStatus} (Demo)`}
                </p>
                {!isCashOnDelivery && payment.transactionId && (
                  <p className="mt-1 break-all text-sm text-gray-700">
                    <span className="font-semibold">Transaction ID:</span> {payment.transactionId}
                  </p>
                )}
              </div>
            </section>

            <section className="px-6 py-6 sm:px-9">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-y border-gray-300 bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
                      <th className="px-3 py-3">Item description</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-3 py-3 text-right">Unit price</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length > 0 ? items.map((item, index) => {
                      const quantity = Number(item.quantity || item.Qty || 1);
                      const price = Number(item.OurPrice || 0);
                      return (
                        <tr
                          key={item._id || `${item.Product || item.title || "book"}-${index}`}
                          className="border-b border-gray-200"
                        >
                          <td className="px-3 py-4">
                            <p className="font-semibold text-gray-900">
                              {item.Product || item.title || "Book"}
                            </p>
                            {item.Description && (
                              <p className="mt-1 text-xs text-gray-500">{item.Description}</p>
                            )}
                          </td>
                          <td className="px-3 py-4 text-right text-gray-700">{quantity}</td>
                          <td className="px-3 py-4 text-right text-gray-700">{formatCurrency(price)}</td>
                          <td className="px-3 py-4 text-right font-medium text-gray-900">
                            {formatCurrency(price * quantity)}
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-gray-500">
                          Item details are unavailable for this order.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <dl className="ml-auto mt-6 max-w-sm space-y-3 text-sm">
                <div className="flex justify-between gap-6 text-gray-600">
                  <dt>Subtotal</dt>
                  <dd>{formatCurrency(subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-6 text-gray-600">
                  <dt>Shipping</dt>
                  <dd>{formatCurrency(payment.shippingCharge)}</dd>
                </div>
                {Number(payment.giftWrapCharge) > 0 && (
                  <div className="flex justify-between gap-6 text-gray-600">
                    <dt>Gift wrapping</dt>
                    <dd>{formatCurrency(payment.giftWrapCharge)}</dd>
                  </div>
                )}
                {Number(payment.codCharge) > 0 && (
                  <div className="flex justify-between gap-6 text-gray-600">
                    <dt>Cash on Delivery charge</dt>
                    <dd>{formatCurrency(payment.codCharge)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-6 border-t-2 border-gray-300 pt-3 text-base font-bold text-gray-900">
                  <dt>Total</dt>
                  <dd>{formatCurrency(payment.amount)}</dd>
                </div>
              </dl>
            </section>

            <footer className="border-t border-gray-200 bg-gray-50 px-6 py-5 text-center sm:px-9">
              <p className="font-semibold text-gray-800">Thank you for shopping with Book Bazaar.</p>
              <p className="mt-1 text-xs text-gray-500">
                This is an order receipt. Card and UPI payments are in demo mode.
              </p>
            </footer>
          </article>
        ) : (
          <p className="no-print text-center text-gray-600">
            Invoice details are unavailable. Please place an order to generate an invoice.
          </p>
        )}
      </div>
    </div>
  );
}

export default PaymentSuccess;
