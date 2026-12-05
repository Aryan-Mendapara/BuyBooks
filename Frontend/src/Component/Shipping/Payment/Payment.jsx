import React, { useEffect, useState } from 'react';
import Logo from '../../../assets/img/logo.png';
import { QRCodeSVG } from 'qrcode.react';
import { FiCreditCard, FiLock, FiSmartphone, FiTruck } from "react-icons/fi";
import { IoIosArrowBack } from "react-icons/io";
import { useLocation, useNavigate } from 'react-router-dom';
import { createDemoPayment, verifyDemoPayment } from '../../ApiServer/PaymentApi.jsx';
import { BillingApiClear, BillingApiGet } from '../../ApiServer/BillingDetailsApi.jsx';
import { getAddress } from '../../ApiServer/ShippingAddress';
import { useDispatch } from 'react-redux';
import { clearBillingDetails } from '../../Redux/Slice/BillingDetailsSlice.jsx';
import { toast } from 'react-toastify';

const paymentOptions = [
    { id: 'Card', title: 'Card', description: 'Credit or debit card', Icon: FiCreditCard },
    { id: 'Cash on Delivery', title: 'Cash', description: 'Pay when your order arrives', Icon: FiTruck },
    { id: 'UPI', title: 'UPI', description: 'Demo QR payment', Icon: FiSmartphone },
];

const getItems = (response) => Array.isArray(response)
    ? response
    : response?.billing || response?.books || [];

const formatCurrency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
})}`;

function Payment() {
    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [selectedMethod, setSelectedMethod] = useState('Card');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [processingProgress, setProcessingProgress] = useState(0);
    const [error, setError] = useState('');
    const [cardDetails, setCardDetails] = useState({
        holder: '',
        number: '',
        expiry: '',
        cvv: '',
    });
    const checkout = location.state || {};
    const grandTotal = Number(checkout.grandTotal) || 0;
    const cashOnDeliveryCharge = selectedMethod === 'Cash on Delivery' ? 20 : 0;
    const payableAmount = grandTotal + cashOnDeliveryCharge;
    const upiPayload = `upi://pay?${new URLSearchParams({
        pa: 'bookbazaar.demo@upi',
        pn: 'Book Bazaar Demo',
        am: payableAmount.toFixed(2),
        cu: 'INR',
        tn: 'Demo order',
    }).toString()}`;

    useEffect(() => {
        if (!isSubmitting) return undefined;

        const interval = window.setInterval(() => {
            setProcessingProgress((progress) => progress >= 100 ? progress : Math.min(progress + 4, 90));
        }, 120);
        return () => window.clearInterval(interval);
    }, [isSubmitting]);

    const updateCardDetails = (field, value) => {
        setCardDetails((current) => ({ ...current, [field]: value }));
    };

    const validateCardDetails = () => {
        const cardNumber = cardDetails.number.replace(/\D/g, '');
        if (!cardDetails.holder.trim()) return 'Enter the name shown on the demo card.';
        if (cardNumber.length < 12 || cardNumber.length > 19) return 'Enter a valid demo card number.';
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardDetails.expiry)) return 'Enter expiry in MM/YY format.';
        const [month, year] = cardDetails.expiry.split('/').map(Number);
        const expiryDate = new Date(2000 + year, month);
        if (expiryDate <= new Date()) return 'The card expiry date must be in the future.';
        if (!/^\d{3,4}$/.test(cardDetails.cvv)) return 'Enter a 3 or 4 digit demo CVV.';
        return '';
    };

    const handlePayment = async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        const cardError = selectedMethod === 'Card' ? validateCardDetails() : '';
        if (cardError) {
            setError(cardError);
            return;
        }

        setError('');
        setProcessingProgress(0);
        setIsSubmitting(true);
        const processingStartedAt = Date.now();

        try {
            if (grandTotal <= 0) {
                throw new Error('Your order total is invalid. Please return to your order summary.');
            }

            const [cartResponse, addressResponse] = await Promise.all([
                BillingApiGet(),
                checkout.shippingAddress ? Promise.resolve(null) : getAddress(),
            ]);
            const items = getItems(cartResponse).map((item) => ({
                ...item,
                quantity: Number(item.quantity || item.Qty || 1),
            }));
            const shippingAddress = checkout.shippingAddress || (Array.isArray(addressResponse?.addresses)
                ? addressResponse.addresses[0]
                : null);

            if (items.length === 0) {
                throw new Error('Your cart is empty. Add books before placing an order.');
            }
            if (!shippingAddress) {
                throw new Error('Please add a shipping address before placing your order.');
            }

            const subtotal = items.reduce(
                (total, item) => total + Number(item.OurPrice || 0) * item.quantity,
                0
            );
            const created = await createDemoPayment({
                amount: payableAmount,
                paymentMethod: selectedMethod,
                items,
                shippingAddress,
                subtotal,
                shippingCharge: Number(checkout.shippingCharge ?? 40),
                giftWrapCharge: Number(checkout.giftWrapCharge ?? Math.max(0, grandTotal - subtotal - 40)),
                codCharge: cashOnDeliveryCharge,
            });

            let payment = created.payment;
            if (selectedMethod !== 'Cash on Delivery') {
                const verified = await verifyDemoPayment({
                    orderId: payment.orderId,
                    status: 'success',
                });
                payment = verified.payment;
            }

            let cartClearFailed = false;
            try {
                await BillingApiClear();
            } catch (clearError) {
                console.error('Order placed, but the cart could not be cleared:', clearError);
                cartClearFailed = true;
            }
            const remainingProcessingTime = Math.max(0, 1800 - (Date.now() - processingStartedAt));
            if (remainingProcessingTime > 0) {
                await new Promise((resolve) => window.setTimeout(resolve, remainingProcessingTime));
            }
            setProcessingProgress(100);
            await new Promise((resolve) => window.setTimeout(resolve, 350));
            dispatch(clearBillingDetails());
            setCardDetails({ holder: '', number: '', expiry: '', cvv: '' });
            toast.success(selectedMethod === 'Cash on Delivery'
                ? 'Cash order placed successfully. Pay when your order arrives.'
                : 'Demo payment successful. No real payment was charged.');
            navigate('/payment/success', {
                state: { payment, cartClearFailed },
                replace: true,
            });
        } catch (paymentError) {
            console.error('Checkout failed:', paymentError);
            setError(paymentError.response?.data?.message || paymentError.message || 'Checkout failed. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const processingMessage = processingProgress >= 100
        ? 'Order confirmed. Preparing your receipt...'
        : selectedMethod === 'Cash on Delivery'
            ? 'Confirming your Cash on Delivery order...'
            : selectedMethod === 'UPI'
                ? 'Verifying demo UPI payment...'
                : 'Authenticating demo card details...';

    if (isSubmitting) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-8">
                <section className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-lg sm:p-8">
                    <header className="mb-6 flex items-center justify-center gap-3 border-b border-gray-200 pb-5">
                        <img src={Logo} alt="Book Bazaar" className="w-20" />
                        <div>
                            <p className="font-bold text-gray-900">Book Bazaar</p>
                            <p className="text-sm text-gray-500">Secure checkout</p>
                        </div>
                    </header>

                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-2xl text-orange-500">
                        <FiLock aria-hidden="true" />
                    </div>
                    <h1 className="mt-4 text-center text-xl font-bold text-gray-900">
                        {selectedMethod === 'Cash on Delivery' ? 'Confirming Order' : 'Simulating Payment'}
                    </h1>
                    <p className="mt-2 text-center text-xs font-semibold tracking-wider text-orange-600">
                        DEMO MODE · SAFE ENVIRONMENT
                    </p>

                    <dl className="mt-6 space-y-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
                        <div className="flex items-center justify-between gap-4 text-sm text-gray-600">
                            <dt>Payment Method</dt>
                            <dd className="font-semibold text-gray-900">
                                {selectedMethod === 'Cash on Delivery' ? 'Cash on Delivery' : selectedMethod}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-4 border-t border-gray-200 pt-3 text-sm text-gray-600">
                            <dt>{selectedMethod === 'Cash on Delivery' ? 'Total Due on Delivery' : 'Demo Amount'}</dt>
                            <dd className="text-xl font-bold text-green-700">{formatCurrency(payableAmount)}</dd>
                        </div>
                    </dl>

                    <div
                        className="mt-6 h-2 overflow-hidden rounded-full bg-gray-200"
                        role="progressbar"
                        aria-label="Order processing progress"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={processingProgress}
                    >
                        <div
                            className="h-full rounded-full bg-orange-500 transition-[width] duration-300"
                            style={{ width: `${processingProgress}%` }}
                        />
                    </div>
                    <div className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-gray-600">
                        {processingProgress < 100 && (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" aria-hidden="true" />
                        )}
                        <p aria-live="polite">{processingMessage}</p>
                    </div>

                    <p className="mt-6 border-t border-gray-200 pt-4 text-center text-xs text-gray-500">
                        <FiLock className="mr-1 inline text-orange-500" aria-hidden="true" />
                        Demo simulation only · No real payment is processed
                    </p>
                </section>
            </main>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 px-4 py-8">
            <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
                <section className="rounded-lg bg-white p-6 shadow-md">
                    <div className="flex items-center justify-center gap-4">
                        <img src={Logo} alt="Book Bazaar" className="w-24" />
                        <h1 className="text-lg font-bold text-gray-700">Book Bazaar</h1>
                    </div>
                    <div className="mt-8 border-b border-gray-300 pb-4">
                        <h2 className="flex items-center justify-between text-lg font-medium text-gray-900">
                            <span>Payable Amount</span>
                            <span className="text-xl font-semibold text-green-700">{formatCurrency(payableAmount)}</span>
                        </h2>
                    </div>
                    <dl className="mt-4 space-y-3 text-sm text-gray-600">
                        <div className="flex justify-between gap-4">
                            <dt>Order total</dt><dd>{formatCurrency(grandTotal)}</dd>
                        </div>
                        {cashOnDeliveryCharge > 0 && (
                            <div className="flex justify-between gap-4 text-orange-700">
                                <dt>Cash on Delivery charge</dt><dd>+ {formatCurrency(cashOnDeliveryCharge)}</dd>
                            </div>
                        )}
                        <div className="flex justify-between gap-4 border-t border-gray-200 pt-3 font-semibold text-gray-900">
                            <dt>Total due</dt><dd>{formatCurrency(payableAmount)}</dd>
                        </div>
                    </dl>
                    <div className="mt-5 border-t border-gray-300 pt-3 text-sm text-gray-600">
                        <p>Book Bazaar checkout</p>
                        <p className="mt-2">Select a payment option to continue.</p>
                    </div>
                </section>

                <form onSubmit={handlePayment} className="rounded-lg bg-white p-6 shadow-md">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="mb-5 flex items-center font-semibold text-gray-800 hover:text-orange-600"
                    >
                        <IoIosArrowBack className="mr-1" size={22} />
                        Back
                    </button>
                    <h2 className="mb-4 border-t border-gray-200 pt-4 text-sm font-medium text-gray-600">
                        SELECT PAYMENT METHOD
                    </h2>

                    <div className="space-y-3">
                        {paymentOptions.map((option) => (
                            <label
                                key={option.id}
                                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                                    selectedMethod === option.id
                                        ? 'border-orange-500 bg-orange-50'
                                        : 'border-gray-200 hover:border-orange-300'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="paymentMethod"
                                    value={option.id}
                                    checked={selectedMethod === option.id}
                                    onChange={() => {
                                        setSelectedMethod(option.id);
                                        setError('');
                                    }}
                                    className="h-4 w-4 accent-orange-500"
                                />
                                <option.Icon className="text-xl text-gray-700" aria-hidden="true" />
                                <span className="flex-1">
                                    <span className="block font-semibold text-gray-900">{option.title}</span>
                                    <span className="text-sm text-gray-500">{option.description}</span>
                                </span>
                            </label>
                        ))}
                    </div>

                    {selectedMethod === 'Card' && (
                        <section className="mt-4 space-y-3 rounded-lg border border-gray-200 p-4">
                            <h3 className="font-semibold text-gray-900">Demo card details</h3>
                            <p className="text-xs text-amber-700">
                                Demo only. Do not enter real card details. Card data is not saved or sent.
                            </p>
                            <label className="block text-sm text-gray-700">
                                Name on card
                                <input
                                    autoComplete="off"
                                    value={cardDetails.holder}
                                    onChange={(event) => updateCardDetails('holder', event.target.value)}
                                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-orange-500"
                                    placeholder="Cardholder name"
                                />
                            </label>
                            <label className="block text-sm text-gray-700">
                                Card number
                                <input
                                    inputMode="numeric"
                                    autoComplete="off"
                                    value={cardDetails.number.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim()}
                                    onChange={(event) => updateCardDetails('number', event.target.value.replace(/\D/g, '').slice(0, 19))}
                                    className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-orange-500"
                                    placeholder="1234 5678 9012 3456"
                                />
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="block text-sm text-gray-700">
                                    Expiry (MM/YY)
                                    <input
                                        inputMode="numeric"
                                        autoComplete="off"
                                        value={cardDetails.expiry}
                                        onChange={(event) => {
                                            const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
                                            updateCardDetails('expiry', digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                                        }}
                                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-orange-500"
                                        placeholder="MM/YY"
                                    />
                                </label>
                                <label className="block text-sm text-gray-700">
                                    CVV
                                    <input
                                        type="password"
                                        inputMode="numeric"
                                        autoComplete="off"
                                        maxLength={4}
                                        value={cardDetails.cvv}
                                        onChange={(event) => updateCardDetails('cvv', event.target.value.replace(/\D/g, '').slice(0, 4))}
                                        className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-orange-500"
                                        placeholder="CVV"
                                    />
                                </label>
                            </div>
                        </section>
                    )}

                    {selectedMethod === 'Cash on Delivery' && (
                        <section className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4">
                            <h3 className="font-semibold text-gray-900">Cash on Delivery</h3>
                            <p className="mt-1 text-sm text-gray-700">
                                Pay the delivery agent when your books arrive.
                            </p>
                            <div className="mt-3 flex justify-between border-t border-orange-200 pt-3 text-sm">
                                <span>Cash on Delivery charge</span>
                                <span className="font-semibold">{formatCurrency(cashOnDeliveryCharge)}</span>
                            </div>
                            <div className="mt-2 flex justify-between text-sm font-bold text-gray-900">
                                <span>Total payable on delivery</span>
                                <span>{formatCurrency(payableAmount)}</span>
                            </div>
                        </section>
                    )}

                    {selectedMethod === 'UPI' && (
                        <section className="mt-4 rounded-lg border border-gray-200 p-4 text-center">
                            <h3 className="font-semibold text-gray-900">Scan demo UPI QR</h3>
                            <div className="mx-auto mt-3 w-fit rounded-lg border border-gray-200 bg-white p-3">
                                <QRCodeSVG value={upiPayload} size={180} level="M" />
                            </div>
                            <p className="mt-3 font-semibold text-gray-900">{formatCurrency(payableAmount)}</p>
                            <p className="mt-1 text-xs text-amber-700">
                                Sample QR for display only. It is not connected to a real UPI account.
                            </p>
                        </section>
                    )}

                    <p className="mt-4 text-xs text-gray-500">
                        Demo checkout only. Card and UPI do not charge real money.
                    </p>
                    {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
                    <button
                        type="submit"
                        disabled={isSubmitting || grandTotal <= 0}
                        className="mt-5 w-full rounded-lg bg-orange-500 px-4 py-3 font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {isSubmitting
                            ? 'Processing...'
                            : selectedMethod === 'Cash on Delivery'
                                ? `Confirm cash order · ${formatCurrency(payableAmount)}`
                                : selectedMethod === 'UPI'
                                    ? `Process demo UPI · ${formatCurrency(payableAmount)}`
                                    : `Process demo card · ${formatCurrency(payableAmount)}`}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default Payment;
