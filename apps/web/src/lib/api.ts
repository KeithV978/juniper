// src/lib/api.ts
import { ApiResponse } from '@ump/shared';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function apiCall<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `API Error: ${response.statusText}`);
  }

  return response.json();
}

export const userAPI = {
  register: (email: string, password: string, username: string, phone?: string) =>
    apiCall('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, username, phone }),
    }),

  login: (email: string, password: string) =>
    apiCall('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getCurrentUser: () => apiCall('/users/me'),

  updateProfile: (data: any) =>
    apiCall('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
};

export const listingAPI = {
  create: (data: FormData) =>
    fetch(`${API_URL}/listings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('token') : ''}`,
      },
      body: data,
    }).then(r => r.json()),

  getAll: (page = 1, limit = 20) =>
    apiCall(`/listings?page=${page}&limit=${limit}`),

  getById: (id: string) =>
    apiCall(`/listings/${id}`),

  getByCategory: (categoryId: string) =>
    apiCall(`/listings/category/${categoryId}`),

  update: (id: string, data: any) =>
    apiCall(`/listings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    apiCall(`/listings/${id}`, { method: 'DELETE' }),
};

export const offerAPI = {
  create: (listingId: string, offeredPrice: number) =>
    apiCall('/offers', {
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, offered_price: offeredPrice }),
    }),

  getById: (id: string) =>
    apiCall(`/offers/${id}`),

  accept: (id: string) =>
    apiCall(`/offers/${id}/accept`, { method: 'POST' }),

  reject: (id: string) =>
    apiCall(`/offers/${id}/reject`, { method: 'POST' }),

  counter: (id: string, price: number) =>
    apiCall(`/offers/${id}/counter`, {
      method: 'POST',
      body: JSON.stringify({ offered_price: price }),
    }),

  getForSeller: () =>
    apiCall('/offers/seller/incoming'),

  getForBuyer: () =>
    apiCall('/offers/buyer/sent'),
};

export const paymentAPI = {
  initiatePayment: (offerId: string) =>
    apiCall('/payments/initiate', {
      method: 'POST',
      body: JSON.stringify({ offer_id: offerId }),
    }),

  verifyPayment: (reference: string) =>
    apiCall(`/payments/verify/${reference}`),
};

export const codeAPI = {
  verifyCode: (transactionId: string, code: string) =>
    apiCall('/codes/verify', {
      method: 'POST',
      body: JSON.stringify({ transaction_id: transactionId, code }),
    }),

  getCodesForTransaction: (transactionId: string) =>
    apiCall(`/codes/transaction/${transactionId}`),
};

export const disputeAPI = {
  create: (transactionId: string, reason: string, evidence?: string) =>
    apiCall('/disputes', {
      method: 'POST',
      body: JSON.stringify({ transaction_id: transactionId, reason, evidence }),
    }),

  getById: (id: string) =>
    apiCall(`/disputes/${id}`),

  getAllForModerator: () =>
    apiCall('/disputes/moderator/assigned'),

  resolve: (id: string, resolution: string, notes?: string) =>
    apiCall(`/disputes/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, moderator_notes: notes }),
    }),
};
