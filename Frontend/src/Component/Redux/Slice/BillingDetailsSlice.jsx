import { createSlice } from '@reduxjs/toolkit';
import React from 'react'

const BillingDetailsSlice = createSlice ({
 name: 'billingDetails',
 initialState: {
    items: [],
 },
    reducers: {
        addToBillingDetails: (state, action) => {
            const exists = state.items.find(items => items._id === action.payload._id);
            if (!exists) {
                state.items.push(action.payload);
            }
        },
        setBillingDetails: (state, action) => {
            state.items = Array.isArray(action.payload) ? action.payload : [];
        },
        removeFromBillingDetails: (state, action) => {
            state.items = state.items.filter(item => item._id !== action.payload);
        },
        clearBillingDetails: (state) => {
            state.items = [];
        }
    }
});

export const { addToBillingDetails, setBillingDetails, removeFromBillingDetails, clearBillingDetails } = BillingDetailsSlice.actions;
export default BillingDetailsSlice.reducer;
