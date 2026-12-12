import { createApi } from '@reduxjs/toolkit/query/react'
import { baseQueryWithAuth } from '@/store/baseQueryWithAuth'

// ===================== Interfaces =====================

export type CastCrewRole = 'actor' | 'actress' | 'director' | 'producer' | 'writer' | 'cinematographer' | 'music_director' | 'editor' | 'other'

export interface ICastCrew {
  name: string
  role: CastCrewRole
  characterName: string
  profileImage: string
  bio: string
  isMainCast: boolean
}

export interface IReview {
  userId: string
  userName: string
  userImage: string
  rating: number
  reviewText: string
  isVerified: boolean
  helpfulCount: number
  createdAt: string
}

export interface ICast {
  name: string
  type: string
  image: string
}

export interface ICrew {
  name: string
  designation: string
  image: string
}

export interface ICompany {
  productionHouse: string
  website: string
  address: string
  state: string
  phone: string
  email: string
}

export interface ICountryPricing {
  countryCode: string
  countryName: string
  currency: string
  askingPrice: number
  negotiable: boolean
  notes: string
}

export type MovieRating = 'G' | 'PG' | 'PG-13' | 'R' | 'NC-17' | 'NR'
export type MovieStatus = 'upcoming' | 'released' | 'in_production'
export type TradeStatus = 'get_it_now' | 'sold_out' | 'out_of_stock' | 'coming_soon' | 'limited_offer' | 'negotiating'

// How the movie card is shown inside its home page section
export type SectionType = 'vertical' | 'horizontal'

// Reference fields come back as an id (or an object if the API populates them)
type Ref = string | { _id: string; [key: string]: unknown } | null

// Single-select reference fields sent from the form: ObjectId string, "" (none) or null
type RefInput = string | null

// Multi-select reference fields sent from the form: array of ObjectIds.
// The backend also accepts "id1,id2", a single id, "" or null and normalizes to an array.
type RefListInput = string[] | string | null

export interface IMovies {
  _id: string
  title: string
  originalTitle: string
  MovieNameImg: string
  shortDesc: string
  description: string
  releaseDate: string
  duration: number // minutes

  // Dropdown references (ObjectId)
  homeSection: Ref // SectionDivider
  homeSectionTitle: Ref // SectionTitle
  PopularGenres: Ref[] // PopularGeners (multi-select)
  PopularLanguages: Ref[] // PopularLanguage (multi-select)
  category: Ref // MovieCategory

  // Home page placement
  sectionType: SectionType // vertical | horizontal card in the section
  order: number // position inside the section (lower comes first)
  homeBanner: boolean // show this movie in the home page banner

  genres: string[]
  languages: string[]
  originalLanguage: string
  rating: MovieRating
  imdbRating: number
  rottenTomatoesRating: number
  posterUrl: string
  backdropUrl: string
  trailerUrl: string
  cloudflareTrailerUid?: string
  galleryImages: string[]
  budget: number
  boxOffice: number
  country: string
  productionCompanies: string[]
  distributors: string[]
  castCrew: ICastCrew[]
  reviews: IReview[]
  averageRating: number
  totalReviews: number
  formats: string[]
  status: MovieStatus
  isActive: boolean
  tags: string[]
  awards: string[]

  // Admin panel fields
  director: string
  producer: string
  productionCost: number
  uaCertification: string
  company?: ICompany
  cast: ICast[]
  crew: ICrew[]

  // Trade fields
  countryPricing: ICountryPricing[]
  vendorId: string | null
  tradeStatus: TradeStatus

  // Visibility schedule
  isScheduled: boolean
  visibleFrom: string | null
  visibleUntil: string | null
  autoDeleteOnExpiry: boolean

  createdAt: string
  updatedAt: string
}

// What the admin form can send (matches the backend validation)
export type MovieInput = Partial<
  Omit<
    IMovies,
    | '_id'
    | 'reviews'
    | 'averageRating'
    | 'totalReviews'
    | 'vendorId'
    | 'createdAt'
    | 'updatedAt'
    | 'genres'
    | 'languages'
    | 'formats'
    | 'homeSection'
    | 'homeSectionTitle'
    | 'PopularGenres'
    | 'PopularLanguages'
    | 'category'
  >
> & {
  // Single-select dropdown values (ObjectId from /movies/form-options). "" is turned into null by the backend
  homeSection?: RefInput
  homeSectionTitle?: RefInput
  category?: RefInput

  // Multi-select dropdown values (array of ObjectIds)
  PopularGenres?: RefListInput
  PopularLanguages?: RefListInput

  // string ("a,b") or array are both accepted by the backend
  genres?: string[] | string
  languages?: string[] | string
  formats?: string[] | string
  // alias used by the admin UI
  geners?: string[] | string
  // loose company fields (backend maps them to `company`)
  productionhouse?: string
  website?: string
  address?: string
  state?: string
  phone?: string
  email?: string
}

// ===================== Form dropdown options =====================

export interface SelectOption {
  value: string
  label: string
}

export interface MovieFormOptions {
  // from DB (ObjectId dropdowns)
  category: SelectOption[]
  homeSection: SelectOption[]
  homeSectionTitle: SelectOption[]
  PopularGenres: SelectOption[]
  PopularLanguages: SelectOption[]
  // from model enums
  rating: SelectOption[]
  status: SelectOption[]
  sectionType: SelectOption[]
  tradeStatus: SelectOption[]
  castCrewRole: SelectOption[]
  formats: SelectOption[]
}

export interface MoviesMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  averageRating?: number
  totalReviews?: number
}

interface MoviesResponse<T = IMovies | IMovies[]> {
  success: boolean
  statusCode: number
  message: string
  data: T
  meta?: MoviesMeta
}

export interface MoviesListResponse {
  data: IMovies[]
  meta: MoviesMeta
}

export interface ReviewsListResponse {
  data: IReview[]
  meta: MoviesMeta
}

export interface GetMoviesParams {
  page?: number
  limit?: number
  search?: string
  genre?: string
  language?: string
  country?: string
  category?: string
  homeSection?: string // SectionDivider ObjectId
  homeSectionTitle?: string // SectionTitle ObjectId
  sectionType?: SectionType
  homeBanner?: boolean
  tradeStatus?: TradeStatus
  status?: MovieStatus
  rating?: MovieRating
  releaseYear?: number
  minRating?: number
  maxRating?: number
  format?: string
  sortBy?: 'title' | 'releaseDate' | 'imdbRating' | 'averageRating' | 'createdAt' | 'order'
  sortOrder?: 'asc' | 'desc'
}

export interface PageParams {
  page?: number
  limit?: number
}

export type AddReviewInput = Pick<IReview, 'userId' | 'userName' | 'rating' | 'reviewText'> &
  Partial<Pick<IReview, 'userImage' | 'isVerified' | 'helpfulCount'>>

const DEFAULT_META: MoviesMeta = { page: 1, limit: 10, total: 0, totalPages: 1 }

const toList = (response: MoviesResponse): MoviesListResponse => ({
  data: Array.isArray(response.data) ? response.data : [response.data],
  meta: response.meta ?? DEFAULT_META,
})

// Drops undefined / empty values so they are not sent as query params
const cleanParams = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''))

// ===================== API =====================

export const moviesApi = createApi({
  reducerPath: 'moviesApi',
  baseQuery: baseQueryWithAuth,
  tagTypes: ['Movies', 'MovieFormOptions'],
  endpoints: (builder) => ({
    // All dropdown options for the Add / Edit Movie form (one call)
    getMovieFormOptions: builder.query<MovieFormOptions, void>({
      query: () => '/movies/form-options',
      transformResponse: (response: MoviesResponse<MovieFormOptions>) => response.data,
      providesTags: ['MovieFormOptions'],
    }),

    getMovies: builder.query<MoviesListResponse, GetMoviesParams | void>({
      query: (params) => ({
        url: '/movies',
        params: cleanParams({ page: 1, limit: 10, ...(params ?? {}) }),
      }),
      transformResponse: toList,
      providesTags: (result) => (result ? [...result.data.map(({ _id }) => ({ type: 'Movies' as const, id: _id })), 'Movies'] : ['Movies']),
    }),

    getMoviesById: builder.query<IMovies, string>({
      query: (id) => `/movies/${id}`,
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      providesTags: (_result, _error, id) => [{ type: 'Movies', id }],
    }),

    getUpcomingMovies: builder.query<MoviesListResponse, PageParams | void>({
      query: (params) => ({
        url: '/movies/upcoming',
        params: cleanParams({ page: 1, limit: 10, ...(params ?? {}) }),
      }),
      transformResponse: toList,
      providesTags: ['Movies'],
    }),

    getTopRatedMovies: builder.query<MoviesListResponse, PageParams | void>({
      query: (params) => ({
        url: '/movies/top-rated',
        params: cleanParams({ page: 1, limit: 10, ...(params ?? {}) }),
      }),
      transformResponse: toList,
      providesTags: ['Movies'],
    }),

    getMoviesByGenre: builder.query<MoviesListResponse, { genre: string } & PageParams>({
      query: ({ genre, ...params }) => ({
        url: `/movies/genre/${encodeURIComponent(genre)}`,
        params: cleanParams({ page: 1, limit: 10, ...params }),
      }),
      transformResponse: toList,
      providesTags: ['Movies'],
    }),

    getMovieReviews: builder.query<
      ReviewsListResponse,
      { id: string; sortBy?: 'rating' | 'createdAt' | 'helpfulCount'; sortOrder?: 'asc' | 'desc' } & PageParams
    >({
      query: ({ id, ...params }) => ({
        url: `/movies/${id}/reviews`,
        params: cleanParams({ page: 1, limit: 10, ...params }),
      }),
      transformResponse: (response: MoviesResponse<IReview[]>) => ({
        data: response.data,
        meta: response.meta ?? DEFAULT_META,
      }),
      providesTags: (_result, _error, { id }) => [{ type: 'Movies', id }],
    }),

    addMovieReview: builder.mutation<IMovies, { id: string; data: AddReviewInput }>({
      query: ({ id, data }) => ({
        url: `/movies/${id}/reviews`,
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Movies', id }],
    }),

    createMovie: builder.mutation<IMovies, MovieInput>({
      query: (data) => ({
        url: '/movies',
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      invalidatesTags: ['Movies'],
    }),

    // The backend validates a JSON body on PUT /movies/:id (no multipart parser
    // on this route), so both update hooks send JSON.
    updateMovie: builder.mutation<IMovies, { id: string; data: MovieInput }>({
      query: ({ id, data }) => ({
        url: `/movies/${id}`,
        method: 'PUT',
        body: data,
      }),
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Movies', id }, 'Movies'],
    }),

    // Kept for existing imports; same behaviour as updateMovie
    updateMovieJson: builder.mutation<IMovies, { id: string; data: MovieInput }>({
      query: ({ id, data }) => ({
        url: `/movies/${id}`,
        method: 'PUT',
        body: data,
      }),
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Movies', id }, 'Movies'],
    }),

    deleteMovie: builder.mutation<IMovies, string>({
      query: (id) => ({
        url: `/movies/${id}`,
        method: 'DELETE',
      }),
      transformResponse: (response: MoviesResponse) => response.data as IMovies,
      invalidatesTags: ['Movies'],
    }),
  }),
})

export const {
  useGetMovieFormOptionsQuery,
  useGetMoviesQuery,
  useGetMoviesByIdQuery,
  useGetUpcomingMoviesQuery,
  useGetTopRatedMoviesQuery,
  useGetMoviesByGenreQuery,
  useGetMovieReviewsQuery,
  useAddMovieReviewMutation,
  useCreateMovieMutation,
  useUpdateMovieMutation,
  useUpdateMovieJsonMutation,
  useDeleteMovieMutation,
} = moviesApi
