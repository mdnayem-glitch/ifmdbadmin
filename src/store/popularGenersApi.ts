import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

// ---------- Interfaces ----------
export type PopularGenersStatus = 'active' | 'inactive'

export interface IPopularGeners {
  _id: string
  title: string
  img: string // Cloudinary URL
  status: PopularGenersStatus
  createdAt: string
  updatedAt: string
}

interface PopularGenersListResponse {
  success: boolean
  statusCode: number
  message: string
  data: IPopularGeners[]
}

interface PopularGenersResponse {
  success: boolean
  statusCode: number
  message: string
  data: IPopularGeners
}

// ---------- API Slice ----------
export const popularGenersApi = createApi({
  reducerPath: 'popularGenersApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['popularGeners'],
  endpoints: (builder) => ({
    // list for the admin panel: all=true includes inactive cards (oldest first)
    getPopularGeners: builder.query<IPopularGeners[], void>({
      query: () => '/popular-geners?all=true',
      transformResponse: (response: PopularGenersListResponse) => response.data,
      providesTags: (result) =>
        result
          ? [...result.map(({ _id }) => ({ type: 'popularGeners' as const, id: _id })), { type: 'popularGeners', id: 'LIST' }]
          : [{ type: 'popularGeners', id: 'LIST' }],
    }),

    // single
    getPopularGenersById: builder.query<IPopularGeners, string>({
      query: (id) => `/popular-geners/${id}`,
      transformResponse: (response: PopularGenersResponse) => response.data,
      providesTags: (_result, _error, id) => [{ type: 'popularGeners', id }],
    }),

    // create: FormData with "title", "status" and the "img" file
    createPopularGeners: builder.mutation<IPopularGeners, FormData>({
      query: (formData) => ({
        url: '/popular-geners',
        method: 'POST',
        body: formData,
        // do NOT set Content-Type: the browser adds it with the multipart boundary
      }),
      transformResponse: (response: PopularGenersResponse) => response.data,
      invalidatesTags: [{ type: 'popularGeners', id: 'LIST' }],
    }),

    // update: FormData with "title", "status" and optionally a new "img" file
    updatePopularGeners: builder.mutation<IPopularGeners, { id: string; formData: FormData }>({
      query: ({ id, formData }) => ({
        url: `/popular-geners/${id}`,
        method: 'PUT',
        body: formData,
      }),
      transformResponse: (response: PopularGenersResponse) => response.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'popularGeners', id },
        { type: 'popularGeners', id: 'LIST' },
      ],
    }),

    // delete
    deletePopularGeners: builder.mutation<IPopularGeners, string>({
      query: (id) => ({
        url: `/popular-geners/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: PopularGenersResponse) => response.data,
      invalidatesTags: (_result, _error, id) => [
        { type: 'popularGeners', id },
        { type: 'popularGeners', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetPopularGenersQuery,
  useGetPopularGenersByIdQuery,
  useCreatePopularGenersMutation,
  useUpdatePopularGenersMutation,
  useDeletePopularGenersMutation,
} = popularGenersApi
