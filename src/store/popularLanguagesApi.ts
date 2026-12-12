import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

// ---------- Interfaces ----------
export type PopularLanguageStatus = 'active' | 'inactive'

export interface IPopularLanguage {
  _id: string
  title: string
  img: string // Cloudinary URL
  status: PopularLanguageStatus
  createdAt: string
  updatedAt: string
}

interface PopularLanguageListResponse {
  success: boolean
  statusCode: number
  message: string
  data: IPopularLanguage[]
}

interface PopularLanguageResponse {
  success: boolean
  statusCode: number
  message: string
  data: IPopularLanguage
}

// ---------- API Slice ----------
export const popularLanguagesApi = createApi({
  reducerPath: 'popularLanguagesApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['popularLanguages'],
  endpoints: (builder) => ({
    // list for the admin panel: all=true includes inactive cards (oldest first)
    getPopularLanguages: builder.query<IPopularLanguage[], void>({
      query: () => '/popular-languages?all=true',
      transformResponse: (response: PopularLanguageListResponse) => response.data,
      providesTags: (result) =>
        result
          ? [...result.map(({ _id }) => ({ type: 'popularLanguages' as const, id: _id })), { type: 'popularLanguages', id: 'LIST' }]
          : [{ type: 'popularLanguages', id: 'LIST' }],
    }),

    // single
    getPopularLanguageById: builder.query<IPopularLanguage, string>({
      query: (id) => `/popular-languages/${id}`,
      transformResponse: (response: PopularLanguageResponse) => response.data,
      providesTags: (_result, _error, id) => [{ type: 'popularLanguages', id }],
    }),

    // create: FormData with "title", "status" and the "img" file
    createPopularLanguage: builder.mutation<IPopularLanguage, FormData>({
      query: (formData) => ({
        url: '/popular-languages',
        method: 'POST',
        body: formData,
        // do NOT set Content-Type: the browser adds it with the multipart boundary
      }),
      transformResponse: (response: PopularLanguageResponse) => response.data,
      invalidatesTags: [{ type: 'popularLanguages', id: 'LIST' }],
    }),

    // update: FormData with "title", "status" and optionally a new "img" file
    updatePopularLanguage: builder.mutation<IPopularLanguage, { id: string; formData: FormData }>({
      query: ({ id, formData }) => ({
        url: `/popular-languages/${id}`,
        method: 'PUT',
        body: formData,
      }),
      transformResponse: (response: PopularLanguageResponse) => response.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'popularLanguages', id },
        { type: 'popularLanguages', id: 'LIST' },
      ],
    }),

    // delete
    deletePopularLanguage: builder.mutation<IPopularLanguage, string>({
      query: (id) => ({
        url: `/popular-languages/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: PopularLanguageResponse) => response.data,
      invalidatesTags: (_result, _error, id) => [
        { type: 'popularLanguages', id },
        { type: 'popularLanguages', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetPopularLanguagesQuery,
  useGetPopularLanguageByIdQuery,
  useCreatePopularLanguageMutation,
  useUpdatePopularLanguageMutation,
  useDeletePopularLanguageMutation,
} = popularLanguagesApi
