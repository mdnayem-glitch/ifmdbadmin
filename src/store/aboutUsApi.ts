import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

export interface ILink {
  label: string
  url: string
}

export interface IStat {
  value: string
  label: string
}

export interface ICard {
  icon: string
  title: string
  description: string
}

export interface IAboutUsContent {
  hero: {
    badge: string
    title: string
    highlight: string
    description: string
    primaryButton: ILink
    secondaryButton: ILink
  }
  stats: IStat[]
  services: { badge: string; title: string; subtitle: string; items: ICard[] }
  mission: { badge: string; title: string; description: string; note: string; values: ICard[] }
  cta: { title: string; subtitle: string; button: ILink }
}

export interface IAboutUs extends IAboutUsContent {
  _id: string
  createdAt: string
  updatedAt: string
}

interface AboutUsResponse {
  success: boolean
  statusCode: number
  message: string
  data: IAboutUs
}

export const aboutUsApi = createApi({
  reducerPath: 'aboutUsApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['aboutUs'],
  endpoints: (builder) => ({
    getAboutUs: builder.query<IAboutUs, void>({
      query: () => '/about-us',
      transformResponse: (response: AboutUsResponse) => response.data,
      providesTags: ['aboutUs'],
    }),

    updateAboutUs: builder.mutation<IAboutUs, IAboutUsContent>({
      query: (body) => ({ url: '/about-us', method: 'PUT', body }),
      transformResponse: (response: AboutUsResponse) => response.data,
      invalidatesTags: ['aboutUs'],
    }),
  }),
})

export const { useGetAboutUsQuery, useUpdateAboutUsMutation } = aboutUsApi
