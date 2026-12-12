import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

// Populate hone ke baad movie ka data
export interface IEnquiryMovie {
  _id: string
  name: string // Movie model ke field name se match karo (name / title)
  img: string // Movie model ke field name se match karo (img / image / poster)
}

export interface IEnquiry {
  _id: string
  // populate nahi hua to string (ObjectId), populate hua to object, default null
  movie: IEnquiryMovie | string | null
  name: string
  email: string
  phone: string
  purpose: string
  message: string
  isDeleted?: boolean
  createdAt: string
  updatedAt: string
}

// Add enquiry ke liye payload
export interface IAddEnquiryPayload {
  movie?: string | null // movie ka _id (optional, general inquiry ke liye null)
  name: string
  email: string
  phone: string
  purpose: string
  message: string
}

interface EnquiryResponse {
  success: boolean
  statusCode: number
  message: string
  data: IEnquiry | IEnquiry[]
}

interface BulkDeleteResponse {
  success: boolean
  statusCode: number
  message: string
  data: { deletedCount: number }
}

export const enquiryApi = createApi({
  reducerPath: 'enquiryApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['enquiry'],
  endpoints: (builder) => ({
    getEnquiry: builder.query<IEnquiry[], void>({
      query: () => '/inquiries',
      transformResponse: (response: EnquiryResponse) => (Array.isArray(response.data) ? response.data : [response.data]),
      providesTags: ['enquiry'],
    }),

    addEnquiry: builder.mutation<IEnquiry, IAddEnquiryPayload>({
      query: (body) => ({
        url: '/inquiries',
        method: 'POST',
        body,
      }),
      transformResponse: (response: EnquiryResponse) => response.data as IEnquiry,
      invalidatesTags: ['enquiry'],
    }),

    deleteEnquiry: builder.mutation<IEnquiry, string>({
      query: (id) => ({
        url: `/inquiries/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: EnquiryResponse) => response.data as IEnquiry,
      invalidatesTags: ['enquiry'],
    }),

    deleteManyEnquiries: builder.mutation<{ deletedCount: number }, string[]>({
      query: (ids) => ({
        url: '/inquiries/bulk-delete',
        method: 'POST',
        body: { ids },
      }),
      transformResponse: (response: BulkDeleteResponse) => response.data,
      invalidatesTags: ['enquiry'],
    }),
  }),
})

export const { useGetEnquiryQuery, useAddEnquiryMutation, useDeleteEnquiryMutation, useDeleteManyEnquiriesMutation } = enquiryApi
