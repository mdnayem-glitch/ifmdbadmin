import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

export interface IFeedback {
  _id: string
  fullname: string
  email: string
  rating: number // 1 - 5
  msg: string
  createdAt: string
  updatedAt: string
}

export interface IFeedbackPayload {
  fullname: string
  email: string
  rating: number
  msg: string
}

export interface IFeedbackMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface IFeedbackListParams {
  page?: number
  limit?: number
  rating?: number
}

export interface IFeedbackList {
  data: IFeedback[]
  meta: IFeedbackMeta
}

interface FeedbackListResponse {
  success: boolean
  statusCode: number
  message: string
  meta: IFeedbackMeta
  data: IFeedback[]
}

interface FeedbackResponse {
  success: boolean
  statusCode: number
  message: string
  data: IFeedback
}

export const feedbackApi = createApi({
  reducerPath: 'feedbackApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['feedbackApi'],
  endpoints: (builder) => ({
    // admin: list (paginated, optional rating filter)
    getFeedback: builder.query<IFeedbackList, IFeedbackListParams | void>({
      query: (params) => ({
        url: '/feedback',
        params: params ?? undefined,
      }),
      transformResponse: (response: FeedbackListResponse) => ({
        data: response.data,
        meta: response.meta,
      }),
      providesTags: ['feedbackApi'],
    }),

    // public: submit the form
    createFeedback: builder.mutation<IFeedback, IFeedbackPayload>({
      query: (body) => ({
        url: '/feedback',
        method: 'POST',
        body,
      }),
      transformResponse: (response: FeedbackResponse) => response.data,
      invalidatesTags: ['feedbackApi'],
    }),

    // admin: delete
    deleteFeedback: builder.mutation<IFeedback, string>({
      query: (id) => ({
        url: `/feedback/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: FeedbackResponse) => response.data,
      invalidatesTags: ['feedbackApi'],
    }),
  }),
})

export const { useGetFeedbackQuery, useCreateFeedbackMutation, useDeleteFeedbackMutation } = feedbackApi
