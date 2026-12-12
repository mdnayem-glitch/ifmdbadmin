import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

export interface ILocation {
  venueName: string
  address: string
  city: string
  state: string
  postalCode: string
  latitude: number
  longitude: number
}

export interface IPerformer {
  name: string
  type: 'artist' | 'comedian' | 'band' | string
  image: string
  bio: string
}

export interface IOrganizer {
  name: string
  email: string
  phone: string
  logo: string
}

export interface ISeatType {
  name: string
  price: number
  totalSeats: number
  availableSeats: number
}

export interface IEventPass {
  name: string
  price: number
  totalPasses: number
  availablePasses: number
  maxPassesPerPerson?: number
  foodIncluded?: boolean
  parkingAvailable?: boolean
  description?: string
}

// Card layout inside a home page section
export type SectionType = 'vertical' | 'horizontal'

// Populated ref (when backend uses populate) or plain ObjectId string
export interface IHomeRef {
  _id: string
  title?: string
  name?: string
}

export interface IEvents {
  _id: string
  title: string
  description: string
  shortDesc?: string
  eventType: string
  category: string
  categoryId?: string
  eventCategories?: string[]
  eventLanguage: string
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  location: ILocation
  ticketPrice: number
  totalSeats: number
  availableSeats: number
  seatTypes: ISeatType[]
  eventPasses?: IEventPass[]
  maxTicketsPerPerson: number
  totalTicketsSold: number
  posterImage: string
  verticalPoster?: string
  galleryImages: string[]
  performers: IPerformer[]
  organizers: IOrganizer[]
  tags: string[]
  videoUrl?: string
  cloudflareVideoUid?: string
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled' | string
  isActive: boolean
  isGovernmentEvent?: boolean
  // ===== Home page placement =====
  homeSection?: string | IHomeRef | null // dropdown -> SectionDivider
  homeSectionTitle?: string | IHomeRef | null // dropdown -> SectionTitle
  sectionType?: SectionType // dropdown: vertical | horizontal
  order?: number // lower comes first
  homeBanner?: boolean // toggle
  isScheduled?: boolean
  visibleFrom?: string | null
  visibleUntil?: string | null
  autoDeleteOnExpiry?: boolean
  vendorId?: string
  createdAt: string
  updatedAt: string
}

interface EventsResponse {
  success: boolean
  statusCode: number
  message: string
  data: IEvents | IEvents[]
}

// Shared helper: build "?page=1&limit=10" style query string
const buildQuery = (params?: Record<string, string | number | boolean | undefined | null>) => {
  if (!params) return ''
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.append(key, String(value))
    }
  })
  const str = qs.toString()
  return str ? `?${str}` : ''
}

const toArray = (response: EventsResponse) => (Array.isArray(response.data) ? response.data : [response.data])

export const eventsApi = createApi({
  reducerPath: 'eventsApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['Events'],
  endpoints: (builder) => ({
    getEvents: builder.query<IEvents[], void>({
      query: () => '/events?vendorOnly=true&limit=1000&sortBy=createdAt&sortOrder=desc',
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    getEventsById: builder.query<IEvents, string>({
      query: (id) => `/events/${id}`,
      transformResponse: (response: EventsResponse) => response.data as IEvents,
      providesTags: (result, error, id) => [{ type: 'Events', id }],
    }),

    createEvents: builder.mutation<IEvents, Partial<IEvents>>({
      query: (newEvent) => ({
        url: 'events',
        method: 'POST',
        body: newEvent, // plain JSON
        headers: {
          'Content-Type': 'application/json', // make sure JSON is sent
        },
      }),
      transformResponse: (response: EventsResponse) => response.data as IEvents,
      invalidatesTags: ['Events'],
    }),

    updateEvents: builder.mutation<IEvents, { id: string; data: Partial<IEvents> | FormData }>({
      query: ({ id, data }) => {
        // Check if data is FormData or JSON
        const isFormData = data instanceof FormData
        return {
          url: `events/${id}`,
          method: 'PUT',
          body: data,
          headers: isFormData ? undefined : { 'Content-Type': 'application/json' },
        }
      },
      transformResponse: (response: EventsResponse) => response.data as IEvents,
      invalidatesTags: (result, error, { id }) => [{ type: 'Events', id }, 'Events'],
    }),

    deleteEvents: builder.mutation<IEvents, string>({
      query: (id) => ({
        url: `events/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: EventsResponse) => response.data as IEvents,
      invalidatesTags: ['Events'],
    }),

    // Get best events this week
    getBestEventsThisWeek: builder.query<IEvents[], { page?: number; limit?: number } | void>({
      query: (params) => `/events/best-this-week${buildQuery(params || undefined)}`,
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    // Get events by category
    getEventsByCategory: builder.query<IEvents[], { categoryId: string; page?: number; limit?: number }>({
      query: ({ categoryId, page, limit }) => `/events/category/${categoryId}${buildQuery({ page, limit })}`,
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    // Get events by language
    getEventsByLanguage: builder.query<IEvents[], { eventLanguage: string; page?: number; limit?: number }>({
      query: ({ eventLanguage, page, limit }) => `/events/language/${eventLanguage}${buildQuery({ page, limit })}`,
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    // ===== Home page placement =====

    // Events shown in the home page banner (homeBanner = true), sorted by order
    getHomeBannerEvents: builder.query<IEvents[], { page?: number; limit?: number } | void>({
      query: (params) => `/events/home-banner${buildQuery(params || undefined)}`,
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    // Events of one home page section, sorted by order
    getEventsByHomeSection: builder.query<
      IEvents[],
      {
        sectionId: string
        homeSectionTitle?: string
        sectionType?: SectionType
        page?: number
        limit?: number
      }
    >({
      query: ({ sectionId, ...rest }) => `/events/home-section/${sectionId}${buildQuery(rest)}`,
      transformResponse: toArray,
      providesTags: ['Events'],
    }),

    // ===== Event Bookings =====

    // Get all event bookings
    getEventBookings: builder.query<
      { bookings: any[]; meta: any },
      {
        page?: number
        limit?: number
        userId?: string
        eventId?: string
        paymentStatus?: string
        bookingStatus?: string
        startDate?: string
        endDate?: string
        sortBy?: string
        sortOrder?: string
      } | void
    >({
      query: (params) => `/events/bookings${buildQuery(params || undefined)}`,
      transformResponse: (response: any) => ({
        bookings: Array.isArray(response.data) ? response.data : [response.data],
        meta: response.meta || { page: 1, limit: 10, total: 0, totalPages: 0 },
      }),
      providesTags: ['Events'],
    }),

    // Get event booking by ID
    getEventBookingById: builder.query<any, string>({
      query: (id) => `/events/bookings/${id}`,
      transformResponse: (response: any) => response.data,
      providesTags: (result, error, id) => [{ type: 'Events', id }],
    }),

    // Delete event booking
    deleteEventBooking: builder.mutation<void, string>({
      query: (id) => ({
        url: `/events/bookings/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Events'],
    }),

    // Cancel event booking
    cancelEventBooking: builder.mutation<any, string>({
      query: (id) => ({
        url: `/events/bookings/${id}/cancel`,
        method: 'PUT',
      }),
      transformResponse: (response: any) => response.data,
      invalidatesTags: ['Events'],
    }),
  }),
})

// Event Booking interfaces
export interface ICustomerDetails {
  name: string
  email: string
  phone: string
}

export interface IEventBooking {
  _id: string
  eventId: IEvents | string
  userId: { _id: string; name: string; email: string; phone?: string } | string
  bookingReference: string
  quantity: number
  bookingType?: 'ticket' | 'pass'
  seatType: string
  eventPass?: string
  passPerks?: {
    foodIncluded: boolean
    parkingAvailable: boolean
    description: string
  }
  eventCategory?: string
  attendanceDate?: string | null
  unitPrice: number
  totalAmount: number
  bookingFee: number
  taxAmount: number
  discountAmount: number
  finalAmount: number
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded'
  bookingStatus: 'confirmed' | 'cancelled' | 'expired'
  paymentMethod: string
  transactionId: string
  bookedAt: string
  expiresAt: string
  customerDetails: ICustomerDetails
  createdAt: string
  updatedAt: string
}

interface EventBookingsResponse {
  success: boolean
  statusCode: number
  message: string
  data: IEventBooking | IEventBooking[]
  meta?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export const {
  useGetEventsQuery,
  useGetEventsByIdQuery,
  useCreateEventsMutation,
  useUpdateEventsMutation,
  useDeleteEventsMutation,
  useGetBestEventsThisWeekQuery,
  useGetEventsByCategoryQuery,
  useGetEventsByLanguageQuery,
  // Home page placement
  useGetHomeBannerEventsQuery,
  useGetEventsByHomeSectionQuery,
  // Event Bookings
  useGetEventBookingsQuery,
  useGetEventBookingByIdQuery,
  useDeleteEventBookingMutation,
  useCancelEventBookingMutation,
} = eventsApi
