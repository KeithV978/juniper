import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Offer } from '@ump/shared';

interface OfferState {
  offers: Offer[];
  currentOffer: Offer | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: OfferState = {
  offers: [],
  currentOffer: null,
  isLoading: false,
  error: null,
};

const offerSlice = createSlice({
  name: 'offers',
  initialState,
  reducers: {
    setOffers: (state, action: PayloadAction<Offer[]>) => {
      state.offers = action.payload;
    },
    addOffer: (state, action: PayloadAction<Offer>) => {
      state.offers.unshift(action.payload);
    },
    updateOffer: (state, action: PayloadAction<Offer>) => {
      const index = state.offers.findIndex(o => o.id === action.payload.id);
      if (index !== -1) {
        state.offers[index] = action.payload;
      }
    },
    setCurrentOffer: (state, action: PayloadAction<Offer | null>) => {
      state.currentOffer = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    setError: (state, action: PayloadAction<string>) => {
      state.error = action.payload;
    },
  },
});

export const { setOffers, addOffer, updateOffer, setCurrentOffer, setLoading, setError } = offerSlice.actions;
export default offerSlice.reducer;
