import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

// ---------- Interfaces ----------
export type AdvertiseStatus = 'active' | 'inactive'

export interface IAdvertise {
  _id: string
  title: string
  subtitle: string
  badge: string
  image: string // Cloudinary URL
  btntext: string
  status: AdvertiseStatus
  link?: string
  createdAt: string
  updatedAt: string
}

interface AdvertiseListResponse {
  success: boolean
  statusCode: number
  message: string
  data: IAdvertise[]
}

interface AdvertiseResponse {
  success: boolean
  statusCode: number
  message: string
  data: IAdvertise
}

// ---------- API Slice ----------
export const advertiseApi = createApi({
  reducerPath: 'advertiseApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['advertise'],
  endpoints: (builder) => ({
    getAdvertise: builder.query<IAdvertise[], void>({
      query: () => '/advertisements',
      transformResponse: (response: AdvertiseListResponse) => response.data,
      providesTags: ['advertise'],
    }),

    getAdvertiseById: builder.query<IAdvertise, string>({
      query: (id) => `/advertisements/${id}`,
      transformResponse: (response: AdvertiseResponse) => response.data,
      providesTags: (_result, _error, id) => [{ type: 'advertise', id }],
    }),

    // FormData: title, subtitle, badge, btntext, status, link (optional), image (file)
    createAdvertise: builder.mutation<IAdvertise, FormData>({
      query: (formData) => ({
        url: '/advertisements',
        method: 'POST',
        body: formData,
        // do NOT set Content-Type: the browser adds it with the multipart boundary
      }),
      transformResponse: (response: AdvertiseResponse) => response.data,
      invalidatesTags: ['advertise'],
    }),

    // FormData: any of the fields above (image optional)
    updateAdvertise: builder.mutation<IAdvertise, { id: string; data: FormData }>({
      query: ({ id, data }) => ({
        url: `/advertisements/${id}`,
        method: 'PUT',
        body: data,
      }),
      transformResponse: (response: AdvertiseResponse) => response.data,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'advertise', id }, 'advertise'],
    }),

    deleteAdvertise: builder.mutation<IAdvertise, string>({
      query: (id) => ({
        url: `/advertisements/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: AdvertiseResponse) => response.data,
      invalidatesTags: ['advertise'],
    }),
  }),
})

export const { useGetAdvertiseQuery, useGetAdvertiseByIdQuery, useCreateAdvertiseMutation, useUpdateAdvertiseMutation, useDeleteAdvertiseMutation } =
  advertiseApi
