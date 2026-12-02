import { useState } from "react";
import { FiBarChart2, FiBookOpen, FiUsers, FiShoppingBag, FiXCircle, FiCheckCircle } from "react-icons/fi";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const formatRupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

function Reports({ stats, books, customers, payments = [], statusCounts = {} }) {
  const now = new Date();
  const [chartView, setChartView] = useState("monthly");
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const paidPayments = payments.filter((payment) => payment.paymentStatus === "Paid");
  const paymentYears = Array.from(new Set([
    now.getFullYear(),
    ...paidPayments
      .map((payment) => new Date(payment.createdAt).getFullYear())
      .filter(Number.isFinite),
  ])).sort((firstYear, secondYear) => firstYear - secondYear);
  const sumPayments = (matchingPayments) => matchingPayments
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const monthlyRevenue = paidPayments
    .filter((payment) => {
      const date = new Date(payment.createdAt);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    })
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const yearlyRevenue = paidPayments
    .filter((payment) => new Date(payment.createdAt).getFullYear() === now.getFullYear())
    .reduce((total, payment) => total + Number(payment.amount || 0), 0);
  const monthlyData = Array.from({ length: 12 }, (_, month) => ({
    label: new Date(selectedYear, month, 1).toLocaleString("en-IN", { month: "short" }),
    amount: sumPayments(paidPayments.filter((payment) => {
      const date = new Date(payment.createdAt);
      return date.getFullYear() === selectedYear && date.getMonth() === month;
    })),
  }));
  const yearlyData = paymentYears.map((year) => ({
    label: String(year),
    amount: sumPayments(paidPayments.filter((payment) => new Date(payment.createdAt).getFullYear() === year)),
  }));
  const chartData = chartView === "monthly" ? monthlyData : yearlyData;

  const reportCards = [
    ["Catalogue size", books.length, FiBookOpen],
    ["Registered customers", customers.length, FiUsers],
    ["Total orders", stats.orders, FiShoppingBag],
    ["Paid orders", statusCounts.paid || paidPayments.length, FiCheckCircle],
    ["Cancelled orders", statusCounts.cancelled || 0, FiXCircle],
    ["Revenue recorded", `₹${Number(stats.revenue || 0).toLocaleString("en-IN")}`, FiBarChart2],
  ];

  return <div>
    <div className="mb-7"><p className="text-[10px] font-bold tracking-[2px] text-orange-600">STORE INSIGHTS</p><h2 className="font-serif text-4xl font-bold">Reports</h2><p className="mt-2 text-sm text-gray-500">Live order and sales report for your Book Bazaar store.</p></div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{reportCards.map(([label, value, Icon]) => <div key={label} className="rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-6"><Icon className="mb-5 text-2xl text-orange-500" /><p className="text-sm text-gray-500">{label}</p><strong className="mt-1 block text-3xl font-bold">{value}</strong></div>)}</div>
    <div className="mt-5 grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-6"><p className="text-sm text-gray-500">Paid revenue this month ({now.toLocaleString("en-IN", { month: "long", year: "numeric" })})</p><strong className="mt-2 block text-3xl font-bold text-green-700">{formatRupees(monthlyRevenue)}</strong></div>
      <div className="rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-6"><p className="text-sm text-gray-500">Paid revenue this year ({now.getFullYear()})</p><strong className="mt-2 block text-3xl font-bold text-green-700">{formatRupees(yearlyRevenue)}</strong></div>
    </div>
    <section className="mt-5 rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-serif text-xl font-bold">Payment revenue</h3>
          <p className="mt-1 text-sm text-gray-500">Paid amounts by month or year</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#d9d2ca] p-1" role="group" aria-label="Payment chart period">
            <button type="button" aria-pressed={chartView === "monthly"} onClick={() => setChartView("monthly")} className={`rounded-md px-3 py-2 text-sm ${chartView === "monthly" ? "bg-orange-500 text-white" : "text-gray-600 hover:bg-[#f7f3ef]"}`}>Month</button>
            <button type="button" aria-pressed={chartView === "yearly"} onClick={() => setChartView("yearly")} className={`rounded-md px-3 py-2 text-sm ${chartView === "yearly" ? "bg-orange-500 text-white" : "text-gray-600 hover:bg-[#f7f3ef]"}`}>Year</button>
          </div>
          {chartView === "monthly" && <select aria-label="Select chart year" value={selectedYear} onChange={(event) => setSelectedYear(Number(event.target.value))} className="rounded-md border border-[#d9d2ca] bg-white px-3 py-2 text-sm">{paymentYears.map((year) => <option key={year} value={year}>{year}</option>)}</select>}
        </div>
      </div>
      <div className="mt-6 h-72 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
            <CartesianGrid stroke="#e9e3dc" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#657078", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#d9d2ca" }} />
            <YAxis tickFormatter={(value) => `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`} tick={{ fill: "#657078", fontSize: 12 }} tickLine={false} axisLine={false} width={64} />
            <Tooltip formatter={(value) => [formatRupees(value), "Paid revenue"]} labelFormatter={(label) => chartView === "monthly" ? `${label} ${selectedYear}` : label} cursor={{ fill: "#f7f3ef" }} />
            <Bar dataKey="amount" name="Paid revenue" fill="#f97316" radius={[4, 4, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
    <div className="mt-5 rounded-xl border border-[#e5dfd8] bg-[#fffdf9] p-8"><h3 className="font-serif text-xl font-bold">Order status report</h3><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><StatusCard label="Pending" value={statusCounts.pending || 0} /><StatusCard label="Processing" value={statusCounts.processing || 0} /><StatusCard label="Shipped" value={statusCounts.shipped || 0} /><StatusCard label="Delivered" value={statusCounts.delivered || 0} /><StatusCard label="Cancelled" value={statusCounts.cancelled || 0} /></div></div>
  </div>;
}

function StatusCard({ label, value }) {
  return <div className="rounded-lg bg-[#f7f3ef] p-4"><p className="text-sm text-gray-500">{label}</p><strong className="mt-1 block text-2xl">{value}</strong></div>;
}

export default Reports;
