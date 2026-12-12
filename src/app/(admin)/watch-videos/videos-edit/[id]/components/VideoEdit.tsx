'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardBody, Form, Button, Row, Col, Spinner, Toast, ToastContainer, Badge, Nav } from 'react-bootstrap'
import { useForm, Controller } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import Select from 'react-select'
import CreatableSelect from 'react-select/creatable'
import DatePicker from '@/components/DatePicker'
import {
  FaPlus,
  FaTrash,
  FaSave,
  FaArrowLeft,
  FaInfoCircle,
  FaHome,
  FaPhotoVideo,
  FaLanguage,
  FaRupeeSign,
  FaTags,
  FaUsers,
  FaFilm,
  FaCalendarAlt,
  FaUpload,
} from 'react-icons/fa'
import { useGetWatchVideoByIdQuery, useUpdateWatchVideoMutation, useGetWatchVideoCategoriesQuery, useGetChannelsQuery } from '@/store/watchVideosApi'
import { useGetWatchVideoFormOptionsQuery } from '@/store/homeRefsApi'
import { useUploadSingleMutation } from '@/store/uploadApi'
import CloudflareVideoUploader from '@/components/CloudflareVideoUploader'
import COUNTRIES from '@/data/countries'

// ==================== VALIDATION ====================
const schema = yup.object().shape({
  title: yup.string().required('Title is required'),
  description: yup.string().required('Description is required'),
  channelId: yup.string().required('Channel is required'),
  videoType: yup.string().oneOf(['single', 'series']).required('Video type is required'),
  category: yup.string().required('Category is required'),
  duration: yup
    .number()
    .transform((v, o) => (o === '' ? 0 : v))
    .min(0)
    .required('Duration is required'),
  releaseDate: yup.string().required('Release date is required'),
  ageRating: yup.string().required('Age rating is required'),
  status: yup.string().oneOf(['draft', 'published', 'archived']).default('draft'),
  isFree: yup.boolean().default(false),
  defaultPrice: yup
    .number()
    .transform((v, o) => (o === '' ? 0 : v))
    .min(0)
    .default(0),
  isFeatured: yup.boolean().default(false),

  // Home page / listing references
  homeSection: yup.string().nullable().optional(),
  homeSectionTitle: yup.string().nullable().optional(),
  PopularGenres: yup.array().of(yup.string().required()).default([]),
  PopularLanguages: yup.array().of(yup.string().required()).default([]),
  sectionType: yup.string().oneOf(['vertical', 'horizontal']).default('vertical'),
  order: yup
    .number()
    .transform((v, o) => (o === '' || Number.isNaN(v) ? 0 : v))
    .min(0)
    .default(0),
  homeBanner: yup.boolean().default(false),
})

type FormValues = yup.InferType<typeof schema>

// ==================== TYPES ====================
interface ICountryPricing {
  countryCode: string
  countryName: string
  currency: string
  price: number
  isActive: boolean
}
interface ICast {
  name: string
  role: string
  image: string
}
interface ICrew {
  name: string
  designation: string
  image: string
}
interface ISubtitle {
  language: string
  languageCode: string
  label: string
  url: string
  isDefault: boolean
  isActive: boolean
}
interface IAudioTrack {
  language: string
  languageCode: string
  label: string
  url: string
  isDefault: boolean
  isActive: boolean
}
interface IEpisode {
  episodeNumber: number
  title: string
  description: string
  videoUrl: string
  downloadUrl?: string
  thumbnailUrl: string
  duration: number
  releaseDate?: string
  isFree: boolean
  price: number
  isActive: boolean
}
interface ISeason {
  seasonNumber: number
  title: string
  description: string
  episodes: IEpisode[]
  releaseDate?: string
  isActive: boolean
}
type Opt = { value: string; label: string }

interface VideoEditProps {
  videoId: string
}

// ==================== CONSTANTS / HELPERS ====================
const LANGUAGE_OPTIONS: Opt[] = [
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Spanish',
  'French',
  'German',
  'Arabic',
  'Chinese',
  'Japanese',
  'Korean',
].map((l) => ({ value: l, label: l }))

const GENRE_OPTIONS: Opt[] = ['Action', 'Comedy', 'Drama', 'Thriller', 'Romance', 'Horror', 'Sci-Fi', 'Documentary', 'Animation', 'Family'].map(
  (g) => ({ value: g, label: g }),
)

const AGE_RATINGS: Opt[] = [
  { value: 'U', label: 'U – Universal' },
  { value: 'UA', label: 'UA – Parental Guidance' },
  { value: 'A', label: 'A – Adult Only' },
  { value: 'S', label: 'S – Restricted' },
  { value: 'PG', label: 'PG' },
  { value: 'PG-13', label: 'PG-13' },
  { value: 'R', label: 'R' },
]

const STATUS_OPTIONS: Opt[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
]

const toYMD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fromYMD = (s?: string | null) => {
  if (!s) return null
  const [y, m, d] = s.split('-').map(Number)
  return y && m && d ? new Date(y, m - 1, d) : null
}
const fmtDuration = (sec: number) => {
  const s = Number(sec) || 0
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  return `${h}h ${m}m ${r}s`
}
// API returns populated objects for refs; the form works with plain string ids.
const idOf = (x: any): string | null => (!x ? null : typeof x === 'string' ? x : x._id || null)
const idsOf = (arr: any): string[] => (Array.isArray(arr) ? (arr.map(idOf).filter(Boolean) as string[]) : [])
const isoToYMD = (s?: string | null) => (s ? toYMD(new Date(s)) : '')

const css = `
.wv-shell { --wv-primary:#4f46e5; --wv-border:#e5e7eb; --wv-muted:#6b7280; --wv-bg:#f6f7fb; }
.wv-page { background:var(--wv-bg); border-radius:16px; padding:20px; }
.wv-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; }
.wv-head h4 { margin:0; font-weight:700; }
.wv-side { position:sticky; top:12px; background:#fff; border:1px solid var(--wv-border); border-radius:14px; padding:10px; }
.wv-side .nav-link { display:flex; align-items:center; gap:10px; color:#374151; border-radius:10px; padding:10px 12px; font-weight:500; cursor:pointer; }
.wv-side .nav-link:hover { background:#f3f4f6; }
.wv-side .nav-link.active { background:var(--wv-primary); color:#fff; }
.wv-card { background:#fff; border:1px solid var(--wv-border); border-radius:14px; box-shadow:0 1px 2px rgba(16,24,40,.04); }
.wv-card .card-body { padding:22px; }
.wv-section-title { font-weight:700; font-size:1.05rem; margin-bottom:4px; }
.wv-section-sub { color:var(--wv-muted); font-size:.85rem; margin-bottom:18px; }
.wv-card .form-label { font-weight:600; font-size:.85rem; color:#374151; margin-bottom:6px; }
.wv-card .form-control, .wv-card .form-select { border-radius:10px; border-color:var(--wv-border); min-height:40px; }
.wv-card .form-control:focus, .wv-card .form-select:focus { border-color:var(--wv-primary); box-shadow:0 0 0 3px rgba(79,70,229,.15); }
.wv-select__control { border-radius:10px !important; border-color:var(--wv-border) !important; min-height:40px !important; }
.wv-select__control--is-focused { border-color:var(--wv-primary) !important; box-shadow:0 0 0 3px rgba(79,70,229,.15) !important; }
.wv-select__multi-value { background:#eef2ff !important; border-radius:6px !important; }
.wv-select__multi-value__label { color:#3730a3 !important; font-weight:500; }
.wv-select__option--is-selected { background:var(--wv-primary) !important; }
.wv-select__menu { z-index:30 !important; border-radius:10px !important; overflow:hidden; }
.wv-seg { display:inline-flex; background:#f3f4f6; border-radius:10px; padding:4px; gap:4px; }
.wv-seg button { border:0; background:transparent; padding:8px 16px; border-radius:8px; font-weight:600; color:#4b5563; }
.wv-seg button.on { background:#fff; color:var(--wv-primary); box-shadow:0 1px 3px rgba(0,0,0,.12); }
.wv-toggle { display:flex; justify-content:space-between; align-items:center; border:1px solid var(--wv-border); border-radius:12px; padding:12px 14px; background:#fff; }
.wv-sub-card { border:1px dashed #cbd5e1; border-radius:12px; padding:14px; background:#fafbff; margin-bottom:12px; }
.wv-row { border:1px solid var(--wv-border); border-radius:12px; padding:12px; margin-bottom:10px; background:#fff; }
.wv-empty { text-align:center; color:var(--wv-muted); padding:26px; background:#f9fafb; border:1px dashed #d1d5db; border-radius:12px; }
.wv-actions { position:sticky; bottom:0; margin-top:18px; background:rgba(255,255,255,.92); backdrop-filter:blur(6px); border:1px solid var(--wv-border); border-radius:14px; padding:12px 16px; display:flex; justify-content:flex-end; gap:10px; z-index:20; }
.react-datepicker-wrapper { width:100%; }
.react-datepicker { border-radius:12px; border-color:var(--wv-border); font-family:inherit; box-shadow:0 10px 30px rgba(0,0,0,.12); }
.react-datepicker__header { background:#f5f6ff; border-bottom-color:var(--wv-border); }
.react-datepicker__day--selected, .react-datepicker__day--keyboard-selected { background:var(--wv-primary) !important; border-radius:8px; }
.react-datepicker-popper { z-index:40 !important; }
.wv-preview { max-height:110px; border-radius:10px; border:1px solid var(--wv-border); }
`

const selectProps = {
  classNamePrefix: 'wv-select',
  menuPortalTarget: typeof document !== 'undefined' ? document.body : null,
  styles: { menuPortal: (b: any) => ({ ...b, zIndex: 2000 }) },
}

// ==================== COMPONENT ====================
const VideoEdit: React.FC<VideoEditProps> = ({ videoId }) => {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState('basic')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [showToast, setShowToast] = useState(false)
  const [toastMessage, setToastMessage] = useState('')
  const [toastVariant, setToastVariant] = useState<'success' | 'danger'>('success')
  const notify = (msg: string, v: 'success' | 'danger') => {
    setToastMessage(msg)
    setToastVariant(v)
    setShowToast(true)
  }

  // Dynamic (non-form) states
  const [genres, setGenres] = useState<string[]>([])
  const [languages, setLanguages] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [countryPricing, setCountryPricing] = useState<ICountryPricing[]>([])
  const [cast, setCast] = useState<ICast[]>([])
  const [crew, setCrew] = useState<ICrew[]>([])
  const [seasons, setSeasons] = useState<ISeason[]>([])
  const [countrySearch, setCountrySearch] = useState('')
  const [subtitles, setSubtitles] = useState<ISubtitle[]>([])
  const [audioTracks, setAudioTracks] = useState<IAudioTrack[]>([])
  const [defaultSubtitleLanguage, setDefaultSubtitleLanguage] = useState('')
  const [defaultAudioLanguage, setDefaultAudioLanguage] = useState('en')

  // Visibility schedule
  const [isScheduled, setIsScheduled] = useState(false)
  const [visibleFrom, setVisibleFrom] = useState<Date | null>(null)
  const [visibleUntil, setVisibleUntil] = useState<Date | null>(null)
  const [autoDeleteOnExpiry, setAutoDeleteOnExpiry] = useState(false)

  // Media
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [trailerUrl, setTrailerUrl] = useState('')
  const [cloudflareVideoUid, setCloudflareVideoUid] = useState('')
  const [cloudflareTrailerUid, setCloudflareTrailerUid] = useState('')
  const [castImageUploading, setCastImageUploading] = useState<number | null>(null)
  const [crewImageUploading, setCrewImageUploading] = useState<number | null>(null)

  // Fetch video
  const { data, isLoading: isLoadingVideo, isError } = useGetWatchVideoByIdQuery(videoId)
  const video = data as any

  // Fetch dropdown data
  const { data: categories = [] } = useGetWatchVideoCategoriesQuery()
  const { data: channelsData } = useGetChannelsQuery({ limit: 100 })
  const channels = channelsData?.data || []

  const { data: formOptions } = useGetWatchVideoFormOptionsQuery()
  const sectionOptions = formOptions?.homeSection ?? []
  const sectionTitleOptions = formOptions?.homeSectionTitle ?? []
  const popularGenreOptions = formOptions?.PopularGenres ?? []
  const popularLanguageOptions = formOptions?.PopularLanguages ?? []

  const channelOptions = useMemo<Opt[]>(() => channels.map((c: any) => ({ value: c._id, label: c.name })), [channels])
  const categoryOptions = useMemo<Opt[]>(() => (categories as any[]).map((c) => ({ value: c.name, label: c.name })), [categories])

  // Mutations
  const [updateVideo, { isLoading: isUpdating }] = useUpdateWatchVideoMutation()
  const [uploadSingle] = useUploadSingleMutation()

  const {
    register,
    handleSubmit,
    watch,
    control,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as any,
    defaultValues: {
      videoType: 'single',
      ageRating: 'U',
      status: 'draft',
      isFree: false,
      defaultPrice: 0,
      isFeatured: false,
      homeSection: null,
      homeSectionTitle: null,
      PopularGenres: [],
      PopularLanguages: [],
      sectionType: 'vertical',
      order: 0,
      homeBanner: false,
    },
  })

  const isFree = watch('isFree')
  const videoType = watch('videoType')
  const durationValue = watch('duration')

  // ---------- Populate form once the video is loaded ----------
  useEffect(() => {
    if (!video) return

    reset({
      title: video.title || '',
      description: video.description || '',
      channelId: idOf(video.channelId) || '',
      videoType: video.videoType || 'single',
      category: video.category || '',
      duration: video.duration || 0,
      releaseDate: isoToYMD(video.releaseDate),
      ageRating: video.ageRating || 'U',
      status: video.status || 'draft',
      isFeatured: !!video.isFeatured,
      isFree: !!video.isFree,
      defaultPrice: video.defaultPrice || 0,

      homeSection: idOf(video.homeSection),
      homeSectionTitle: idOf(video.homeSectionTitle),
      PopularGenres: idsOf(video.PopularGenres),
      PopularLanguages: idsOf(video.PopularLanguages),
      sectionType: video.sectionType || 'vertical',
      order: video.order || 0,
      homeBanner: !!video.homeBanner,
    })

    setVideoUrl(video.videoUrl || '')
    setTrailerUrl(video.trailerUrl || '')
    setCloudflareVideoUid(video.cloudflareVideoUid || '')
    setCloudflareTrailerUid(video.cloudflareTrailerUid || '')

    setGenres(video.genres || [])
    setLanguages(video.languages || [])
    setTags(video.tags || [])
    setCountryPricing(video.countryPricing || [])
    setCast(video.cast || [])
    setCrew(video.crew || [])
    setSeasons(JSON.parse(JSON.stringify(video.seasons || [])))

    setSubtitles(video.subtitles || [])
    setAudioTracks(video.audioTracks || [])
    setDefaultSubtitleLanguage(video.defaultSubtitleLanguage || '')
    setDefaultAudioLanguage(video.defaultAudioLanguage || 'en')

    setIsScheduled(!!video.isScheduled)
    setVisibleFrom(video.visibleFrom ? new Date(video.visibleFrom) : null)
    setVisibleUntil(video.visibleUntil ? new Date(video.visibleUntil) : null)
    setAutoDeleteOnExpiry(!!video.autoDeleteOnExpiry)
  }, [video, reset])

  // ---------- Countries ----------
  const filteredCountries = COUNTRIES.filter(
    (c) => c.name.toLowerCase().includes(countrySearch.toLowerCase()) || c.code.toLowerCase().includes(countrySearch.toLowerCase()),
  )
  const addCountryPricing = (country: (typeof COUNTRIES)[0]) => {
    if (!countryPricing.find((cp) => cp.countryCode === country.code)) {
      setCountryPricing([
        ...countryPricing,
        { countryCode: country.code, countryName: country.name, currency: country.currency, price: 0, isActive: true },
      ])
    }
    setCountrySearch('')
  }
  const removeCountryPricing = (i: number) => setCountryPricing(countryPricing.filter((_, x) => x !== i))
  const updateCountryPricing = (i: number, field: keyof ICountryPricing, value: any) => {
    const u = [...countryPricing]
    u[i] = { ...u[i], [field]: value }
    setCountryPricing(u)
  }

  // ---------- Cast / Crew ----------
  const addCastMember = () => setCast([...cast, { name: '', role: '', image: '' }])
  const removeCastMember = (i: number) => setCast(cast.filter((_, x) => x !== i))
  const updateCastMember = (i: number, f: keyof ICast, v: string) => {
    const u = [...cast]
    u[i] = { ...u[i], [f]: v }
    setCast(u)
  }
  const handleCastImageUpload = async (i: number, file: File) => {
    setCastImageUploading(i)
    try {
      updateCastMember(i, 'image', await uploadSingle(file).unwrap())
    } catch {
      notify('Failed to upload cast image', 'danger')
    } finally {
      setCastImageUploading(null)
    }
  }

  const addCrewMember = () => setCrew([...crew, { name: '', designation: '', image: '' }])
  const removeCrewMember = (i: number) => setCrew(crew.filter((_, x) => x !== i))
  const updateCrewMember = (i: number, f: keyof ICrew, v: string) => {
    const u = [...crew]
    u[i] = { ...u[i], [f]: v }
    setCrew(u)
  }
  const handleCrewImageUpload = async (i: number, file: File) => {
    setCrewImageUploading(i)
    try {
      updateCrewMember(i, 'image', await uploadSingle(file).unwrap())
    } catch {
      notify('Failed to upload crew image', 'danger')
    } finally {
      setCrewImageUploading(null)
    }
  }

  // ---------- Subtitles ----------
  const addSubtitle = () =>
    setSubtitles([...subtitles, { language: '', languageCode: '', label: '', url: '', isDefault: subtitles.length === 0, isActive: true }])
  const removeSubtitle = (i: number) => setSubtitles(subtitles.filter((_, x) => x !== i))
  const patchSubtitle = (i: number, patch: Partial<ISubtitle>) => {
    const u = subtitles.map((s, x) => (x === i ? { ...s, ...patch } : s))
    if (patch.isDefault)
      u.forEach((s, x) => {
        if (x !== i) s.isDefault = false
      })
    setSubtitles(u)
  }
  const handleSubtitleFileUpload = async (i: number, file: File) => {
    try {
      patchSubtitle(i, { url: await uploadSingle(file).unwrap() })
    } catch {
      notify('Failed to upload subtitle file', 'danger')
    }
  }

  // ---------- Audio tracks ----------
  const addAudioTrack = () =>
    setAudioTracks([...audioTracks, { language: '', languageCode: '', label: '', url: '', isDefault: audioTracks.length === 0, isActive: true }])
  const removeAudioTrack = (i: number) => setAudioTracks(audioTracks.filter((_, x) => x !== i))
  const patchAudioTrack = (i: number, patch: Partial<IAudioTrack>) => {
    const u = audioTracks.map((a, x) => (x === i ? { ...a, ...patch } : a))
    if (patch.isDefault)
      u.forEach((a, x) => {
        if (x !== i) a.isDefault = false
      })
    setAudioTracks(u)
  }

  // ---------- Seasons / Episodes ----------
  const addSeason = () =>
    setSeasons([
      ...seasons,
      { seasonNumber: seasons.length + 1, title: `Season ${seasons.length + 1}`, description: '', episodes: [], isActive: true },
    ])
  const removeSeason = (i: number) => setSeasons(seasons.filter((_, x) => x !== i))
  const updateSeason = (i: number, f: keyof ISeason, v: any) => {
    const u = [...seasons]
    u[i] = { ...u[i], [f]: v }
    setSeasons(u)
  }
  const addEpisode = (si: number) => {
    setSeasons((prev) => {
      const u = JSON.parse(JSON.stringify(prev)) as ISeason[]
      const n = u[si].episodes.length + 1
      u[si].episodes.push({
        episodeNumber: n,
        title: `Episode ${n}`,
        description: '',
        videoUrl: '',
        downloadUrl: '',
        thumbnailUrl: '',
        duration: 0,
        isFree: false,
        price: 0,
        isActive: true,
      })
      return u
    })
  }
  const removeEpisode = (si: number, ei: number) => {
    const u = [...seasons]
    u[si] = { ...u[si], episodes: u[si].episodes.filter((_, x) => x !== ei) }
    setSeasons(u)
  }
  const updateEpisode = (si: number, ei: number, f: keyof IEpisode, v: any) => {
    setSeasons((prev) => {
      const u = JSON.parse(JSON.stringify(prev))
      u[si].episodes[ei] = { ...u[si].episodes[ei], [f]: v }
      return u
    })
  }
  const handleEpisodeUploaded = (si: number, ei: number, uid: string, url: string) => {
    setSeasons((prev) => {
      const u = JSON.parse(JSON.stringify(prev))
      const ep = u[si].episodes[ei]
      ep.videoUrl = url
      const cfCode = url.match(/customer-([^.]+)\.cloudflarestream/)?.[1]
      if (cfCode && uid) ep.downloadUrl = `https://customer-${cfCode}.cloudflarestream.com/${uid}/downloads/default.mp4`
      return u
    })
  }

  // ---------- Submit ----------
  const onInvalid = () => {
    setActiveTab('basic')
    notify('Please fix the highlighted fields in Basic Info', 'danger')
  }

  const onSubmit = async (values: FormValues) => {
    if (values.videoType === 'series') {
      const missingVideo = seasons.some((s) => s.episodes.some((ep) => !ep.videoUrl))
      if (missingVideo) {
        notify('Some episodes are missing a video. Please wait for all uploads to complete before saving.', 'danger')
        return
      }
    }
    if (isScheduled && visibleFrom && visibleUntil && visibleUntil < visibleFrom) {
      notify('"Visible Until" must be after "Visible From"', 'danger')
      return
    }

    setIsSubmitting(true)
    try {
      let thumbnailUrl = video?.thumbnailUrl || ''
      let posterUrl = video?.posterUrl || ''

      if (thumbnailFile) {
        try {
          thumbnailUrl = await uploadSingle(thumbnailFile).unwrap()
        } catch {
          notify('Failed to upload horizontal poster', 'danger')
          return
        }
      }
      if (posterFile) {
        try {
          posterUrl = await uploadSingle(posterFile).unwrap()
        } catch {
          notify('Failed to upload vertical poster', 'danger')
          return
        }
      }

      const updateData: any = {
        ...values,
        genres,
        languages,
        tags,
        countryPricing,
        cast,
        crew,
        seasons: values.videoType === 'series' ? seasons : [],
        subtitles: subtitles.filter((s) => s.url && s.language),
        audioTracks: audioTracks.filter((a) => a.url && a.language),
        defaultSubtitleLanguage,
        defaultAudioLanguage,

        // Home page / listing references (send plain ids)
        homeSection: values.homeSection || null,
        homeSectionTitle: values.homeSectionTitle || null,
        PopularGenres: values.PopularGenres || [],
        PopularLanguages: values.PopularLanguages || [],
        sectionType: values.sectionType || 'vertical',
        order: Number(values.order) || 0,
        homeBanner: !!values.homeBanner,

        // Visibility schedule
        isScheduled,
        visibleFrom: isScheduled && visibleFrom ? visibleFrom.toISOString() : null,
        visibleUntil: isScheduled && visibleUntil ? visibleUntil.toISOString() : null,
        autoDeleteOnExpiry: isScheduled ? autoDeleteOnExpiry : false,
      }

      // Only send media fields that have a value, so URLs aren't wiped
      // if the API stripped them from the read response.
      if (thumbnailUrl) updateData.thumbnailUrl = thumbnailUrl
      if (posterUrl) updateData.posterUrl = posterUrl
      if (videoUrl) updateData.videoUrl = videoUrl
      if (trailerUrl) updateData.trailerUrl = trailerUrl
      if (cloudflareVideoUid) updateData.cloudflareVideoUid = cloudflareVideoUid
      if (cloudflareTrailerUid) updateData.cloudflareTrailerUid = cloudflareTrailerUid

      await updateVideo({ id: videoId, data: updateData }).unwrap()
      notify('Video updated successfully!', 'success')
      setTimeout(() => router.push('/watch-videos/videos-list'), 1500)
    } catch (error: any) {
      console.error('Update error:', error)
      notify(error?.data?.message || 'Failed to update video', 'danger')
    } finally {
      setIsSubmitting(false)
    }
  }

  // ---------- Small render helpers ----------
  const basicHasError = !!(errors.title || errors.description || errors.channelId || errors.category || errors.duration || errors.releaseDate)

  const navItems = [
    { key: 'basic', label: 'Basic Info', icon: <FaInfoCircle />, error: basicHasError },
    { key: 'home', label: 'Home Page & Listing', icon: <FaHome /> },
    { key: 'media', label: 'Media', icon: <FaPhotoVideo /> },
    { key: 'subtitles', label: 'Languages & Subtitles', icon: <FaLanguage /> },
    { key: 'pricing', label: 'Pricing', icon: <FaRupeeSign /> },
    { key: 'tags', label: 'Tags & Genres', icon: <FaTags /> },
    { key: 'castcrew', label: 'Cast & Crew', icon: <FaUsers /> },
    ...(videoType === 'series' ? [{ key: 'episodes', label: 'Seasons & Episodes', icon: <FaFilm /> }] : []),
    { key: 'schedule', label: 'Visibility Schedule', icon: <FaCalendarAlt /> },
  ]

  const chipSelect = (value: string[], onChange: (v: string[]) => void, placeholder: string, base: Opt[] = []) => (
    <CreatableSelect
      {...selectProps}
      isMulti
      options={base}
      placeholder={placeholder}
      value={value.map((v) => ({ value: v, label: v }))}
      onChange={(opts) => onChange((opts as Opt[]).map((o) => o.value))}
      formatCreateLabel={(v) => `Add "${v}"`}
    />
  )

  const sectionHeader = (title: string, sub: string) => (
    <>
      <div className="wv-section-title">{title}</div>
      <div className="wv-section-sub">{sub}</div>
    </>
  )

  const avatar = (src?: string) =>
    src ? (
      <img src={src} alt="" className="rounded-circle" style={{ width: 40, height: 40, objectFit: 'cover' }} />
    ) : (
      <div className="rounded-circle bg-light border" style={{ width: 40, height: 40 }} />
    )

  // ---------- Loading / error ----------
  if (isLoadingVideo) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2">Loading video data...</p>
        </CardBody>
      </Card>
    )
  }

  if (isError || !video) {
    return (
      <Card>
        <CardBody className="text-center py-5 text-danger">
          <p>Failed to load video data.</p>
          <Button variant="outline-primary" onClick={() => router.back()}>
            Go Back
          </Button>
        </CardBody>
      </Card>
    )
  }

  const saving = isUpdating || isSubmitting

  return (
    <div className="wv-shell">
      <style>{css}</style>

      <ToastContainer position="top-end" className="p-3" style={{ zIndex: 3000 }}>
        <Toast show={showToast} onClose={() => setShowToast(false)} delay={3500} autohide bg={toastVariant}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>

      <Form onSubmit={handleSubmit(onSubmit, onInvalid)}>
        <div className="wv-page">
          <div className="wv-head">
            <div className="d-flex align-items-center gap-3">
              <Button variant="outline-secondary" type="button" onClick={() => router.back()}>
                <FaArrowLeft className="me-2" /> Back
              </Button>
              <div>
                <h4>Edit Watch Video</h4>
                <small className="text-muted">{video.title}</small>
              </div>
            </div>
            <div className="d-flex gap-2">
              <Badge bg={video.status === 'published' ? 'success' : video.status === 'draft' ? 'warning' : 'secondary'} className="px-3 py-2">
                {String(video.status || '').toUpperCase()}
              </Badge>
              <Badge bg={videoType === 'series' ? 'info' : 'primary'} className="px-3 py-2">
                {videoType === 'series' ? 'Web Series' : 'Single Movie'}
              </Badge>
            </div>
          </div>

          <Row className="g-3">
            {/* Side navigation */}
            <Col lg={3}>
              <Nav className="wv-side flex-column" activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'basic')}>
                {navItems.map((n) => (
                  <Nav.Link key={n.key} eventKey={n.key} className={activeTab === n.key ? 'active' : ''}>
                    {n.icon} <span className="flex-grow-1">{n.label}</span>
                    {n.error && (
                      <Badge bg="danger" pill>
                        !
                      </Badge>
                    )}
                  </Nav.Link>
                ))}
              </Nav>
            </Col>

            {/* Content */}
            <Col lg={9}>
              {/* ============ BASIC ============ */}
              {activeTab === 'basic' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Basic Information', 'Core details shown across the app')}
                    <Row className="g-3">
                      <Col md={12}>
                        <Form.Label>Content Type *</Form.Label>
                        <Controller
                          name="videoType"
                          control={control}
                          render={({ field }) => (
                            <div className="wv-seg d-flex">
                              <button type="button" className={field.value === 'single' ? 'on' : ''} onClick={() => field.onChange('single')}>
                                🎬 Single Video / Movie
                              </button>
                              <button type="button" className={field.value === 'series' ? 'on' : ''} onClick={() => field.onChange('series')}>
                                📺 Series / Web Series
                              </button>
                            </div>
                          )}
                        />
                        <Form.Text className="text-muted d-block mt-1">This controls whether seasons / episodes are enabled.</Form.Text>
                      </Col>

                      <Col md={12}>
                        <Form.Label>Title *</Form.Label>
                        <Form.Control {...register('title')} isInvalid={!!errors.title} placeholder="Enter video title" />
                        <Form.Control.Feedback type="invalid">{errors.title?.message}</Form.Control.Feedback>
                      </Col>

                      <Col md={12}>
                        <Form.Label>Description *</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={4}
                          {...register('description')}
                          isInvalid={!!errors.description}
                          placeholder="Write a short synopsis…"
                        />
                        <Form.Control.Feedback type="invalid">{errors.description?.message}</Form.Control.Feedback>
                      </Col>

                      <Col md={6}>
                        <Form.Label>Channel *</Form.Label>
                        <Controller
                          name="channelId"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={channelOptions}
                              placeholder="Select channel"
                              isClearable
                              value={channelOptions.find((o) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt)?.value || '')}
                            />
                          )}
                        />
                        {errors.channelId && <div className="text-danger small mt-1">{errors.channelId.message}</div>}
                      </Col>

                      <Col md={6}>
                        <Form.Label>Category *</Form.Label>
                        <Controller
                          name="category"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={categoryOptions}
                              placeholder="Select category"
                              isClearable
                              value={categoryOptions.find((o) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt)?.value || '')}
                            />
                          )}
                        />
                        {errors.category && <div className="text-danger small mt-1">{errors.category.message}</div>}
                      </Col>

                      <Col md={4}>
                        <Form.Label>Duration (seconds) *</Form.Label>
                        <Form.Control type="number" min={0} {...register('duration')} isInvalid={!!errors.duration} />
                        <Form.Text className="text-muted">{fmtDuration(Number(durationValue))}</Form.Text>
                        <Form.Control.Feedback type="invalid">{errors.duration?.message}</Form.Control.Feedback>
                      </Col>

                      <Col md={4}>
                        <Form.Label>Release Date *</Form.Label>
                        <Controller
                          name="releaseDate"
                          control={control}
                          render={({ field }) => (
                            <DatePicker
                              selected={fromYMD(field.value)}
                              onChange={(d: Date | null) => field.onChange(d ? toYMD(d) : '')}
                              dateFormat="dd MMM yyyy"
                              placeholderText="Select date"
                              showMonthDropdown
                              showYearDropdown
                              dropdownMode="select"
                              isClearable
                              className={`form-control ${errors.releaseDate ? 'is-invalid' : ''}`}
                            />
                          )}
                        />
                        {errors.releaseDate && <div className="text-danger small mt-1">{errors.releaseDate.message}</div>}
                      </Col>

                      <Col md={4}>
                        <Form.Label>Age Rating *</Form.Label>
                        <Controller
                          name="ageRating"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={AGE_RATINGS}
                              value={AGE_RATINGS.find((o) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt).value)}
                            />
                          )}
                        />
                      </Col>

                      <Col md={4}>
                        <Form.Label>Status</Form.Label>
                        <Controller
                          name="status"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={STATUS_OPTIONS}
                              value={STATUS_OPTIONS.find((o) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt).value)}
                            />
                          )}
                        />
                      </Col>

                      <Col md={8}>
                        <div className="wv-toggle mt-md-4">
                          <div>
                            <strong>Featured Video</strong>
                            <div className="text-muted small">Show in featured lists</div>
                          </div>
                          <Form.Check type="switch" id="featured-switch" {...register('isFeatured')} />
                        </div>
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ HOME PAGE & LISTING ============ */}
              {activeTab === 'home' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Home Page & Listing', 'Control where and how this video appears on the home page')}
                    <Row className="g-3">
                      <Col md={6}>
                        <Form.Label>Home Section</Form.Label>
                        <Controller
                          name="homeSection"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={sectionOptions}
                              placeholder="Select section"
                              isClearable
                              isLoading={!formOptions}
                              value={sectionOptions.find((o: Opt) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt)?.value || null)}
                            />
                          )}
                        />
                        <Form.Text className="text-muted">Which section divider this video belongs to</Form.Text>
                      </Col>

                      <Col md={6}>
                        <Form.Label>Home Section Title</Form.Label>
                        <Controller
                          name="homeSectionTitle"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              options={sectionTitleOptions}
                              placeholder="Select section title"
                              isClearable
                              isLoading={!formOptions}
                              value={sectionTitleOptions.find((o: Opt) => o.value === field.value) || null}
                              onChange={(o) => field.onChange((o as Opt)?.value || null)}
                            />
                          )}
                        />
                        <Form.Text className="text-muted">Heading displayed above the row</Form.Text>
                      </Col>

                      <Col md={6}>
                        <Form.Label>Popular Genres</Form.Label>
                        <Controller
                          name="PopularGenres"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              isMulti
                              closeMenuOnSelect={false}
                              options={popularGenreOptions}
                              placeholder="Select one or more genres"
                              isLoading={!formOptions}
                              value={popularGenreOptions.filter((o: Opt) => (field.value || []).includes(o.value))}
                              onChange={(opts) => field.onChange((opts as Opt[]).map((o) => o.value))}
                            />
                          )}
                        />
                      </Col>

                      <Col md={6}>
                        <Form.Label>Popular Languages</Form.Label>
                        <Controller
                          name="PopularLanguages"
                          control={control}
                          render={({ field }) => (
                            <Select
                              {...selectProps}
                              isMulti
                              closeMenuOnSelect={false}
                              options={popularLanguageOptions}
                              placeholder="Select one or more languages"
                              isLoading={!formOptions}
                              value={popularLanguageOptions.filter((o: Opt) => (field.value || []).includes(o.value))}
                              onChange={(opts) => field.onChange((opts as Opt[]).map((o) => o.value))}
                            />
                          )}
                        />
                      </Col>

                      <Col md={6}>
                        <Form.Label>Card Layout in Section</Form.Label>
                        <Controller
                          name="sectionType"
                          control={control}
                          render={({ field }) => (
                            <div className="wv-seg d-flex">
                              <button type="button" className={field.value === 'vertical' ? 'on' : ''} onClick={() => field.onChange('vertical')}>
                                ▯ Vertical
                              </button>
                              <button type="button" className={field.value === 'horizontal' ? 'on' : ''} onClick={() => field.onChange('horizontal')}>
                                ▭ Horizontal
                              </button>
                            </div>
                          )}
                        />
                      </Col>

                      <Col md={3}>
                        <Form.Label>Order</Form.Label>
                        <Form.Control type="number" min={0} {...register('order')} />
                        <Form.Text className="text-muted">Lower comes first</Form.Text>
                      </Col>

                      <Col md={3}>
                        <Form.Label>Home Banner</Form.Label>
                        <div className="wv-toggle">
                          <span className="small">Show in banner</span>
                          <Form.Check type="switch" id="banner-switch" {...register('homeBanner')} />
                        </div>
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ MEDIA ============ */}
              {activeTab === 'media' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Media', 'Replace the video, trailer or artwork — leave untouched to keep the current ones')}
                    <Row className="g-3">
                      <Col md={12}>
                        <div className="wv-sub-card">
                          <h6 className="mb-3">📽️ Main Video (Cloudflare Stream)</h6>
                          {videoUrl && (
                            <div className="mb-3 p-2 bg-light rounded">
                              <small className="text-success">✅ Current video: {videoUrl.substring(0, 60)}...</small>
                            </div>
                          )}
                          <CloudflareVideoUploader
                            onUploadComplete={(uid: string, url: string) => {
                              setVideoUrl(url)
                              setCloudflareVideoUid(uid)
                            }}
                            uploadType="main"
                            videoType={videoType as any}
                            existingUid={cloudflareVideoUid}
                          />
                        </div>
                      </Col>
                      <Col md={12}>
                        <div className="wv-sub-card">
                          <h6 className="mb-3">🎬 Trailer (Cloudflare Stream)</h6>
                          {trailerUrl && (
                            <div className="mb-3 p-2 bg-light rounded">
                              <small className="text-success">✅ Current trailer: {trailerUrl.substring(0, 60)}...</small>
                            </div>
                          )}
                          <CloudflareVideoUploader
                            onUploadComplete={(uid: string, url: string) => {
                              setTrailerUrl(url)
                              setCloudflareTrailerUid(uid)
                            }}
                            uploadType="trailer"
                            videoType={videoType as any}
                            existingUid={cloudflareTrailerUid}
                          />
                        </div>
                      </Col>
                      <Col md={6}>
                        <Form.Label>Horizontal Poster</Form.Label>
                        <Form.Control type="file" accept="image/*" onChange={(e: any) => setThumbnailFile(e.target.files?.[0] || null)} />
                        {(thumbnailFile || video.thumbnailUrl) && (
                          <img
                            src={thumbnailFile ? URL.createObjectURL(thumbnailFile) : video.thumbnailUrl}
                            alt="Thumbnail preview"
                            className="wv-preview mt-2"
                          />
                        )}
                      </Col>
                      <Col md={6}>
                        <Form.Label>Vertical Poster</Form.Label>
                        <Form.Control type="file" accept="image/*" onChange={(e: any) => setPosterFile(e.target.files?.[0] || null)} />
                        {(posterFile || video.posterUrl) && (
                          <img
                            src={posterFile ? URL.createObjectURL(posterFile) : video.posterUrl}
                            alt="Poster preview"
                            className="wv-preview mt-2"
                          />
                        )}
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ LANGUAGES & SUBTITLES ============ */}
              {activeTab === 'subtitles' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Languages & Subtitles', 'Multi-language subtitles and dubbed audio')}

                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="mb-0">📝 Subtitles / Captions</h6>
                      <Button size="sm" variant="outline-primary" type="button" onClick={addSubtitle}>
                        <FaPlus className="me-1" /> Add Subtitle
                      </Button>
                    </div>
                    {subtitles.length === 0 ? (
                      <div className="wv-empty mb-4">No subtitles added. Supports VTT, SRT, ASS.</div>
                    ) : (
                      subtitles.map((sub, i) => (
                        <div key={i} className="wv-row">
                          <Row className="g-2 align-items-end">
                            <Col md={3}>
                              <Form.Label className="small">Language</Form.Label>
                              <Select
                                {...selectProps}
                                options={LANGUAGE_OPTIONS}
                                placeholder="Select"
                                value={LANGUAGE_OPTIONS.find((o) => o.value === sub.language) || null}
                                onChange={(o) => {
                                  const lang = (o as Opt)?.value || ''
                                  patchSubtitle(i, { language: lang, languageCode: lang.toLowerCase().substring(0, 2), label: lang })
                                }}
                              />
                            </Col>
                            <Col md={3}>
                              <Form.Label className="small">Label</Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="e.g. English CC"
                                value={sub.label}
                                onChange={(e) => patchSubtitle(i, { label: e.target.value })}
                              />
                            </Col>
                            <Col md={3}>
                              <Form.Label className="small">File (VTT/SRT)</Form.Label>
                              <Form.Control
                                type="file"
                                size="sm"
                                accept=".vtt,.srt,.ass"
                                onChange={(e: any) => {
                                  const f = e.target.files?.[0]
                                  if (f) handleSubtitleFileUpload(i, f)
                                }}
                              />
                              {sub.url && <small className="text-success">✅ Uploaded</small>}
                            </Col>
                            <Col md={3} className="d-flex align-items-center gap-3 justify-content-end">
                              <Form.Check
                                type="switch"
                                id={`sub-def-${i}`}
                                label="Default"
                                checked={sub.isDefault}
                                onChange={(e) => patchSubtitle(i, { isDefault: e.target.checked })}
                              />
                              <Form.Check
                                type="switch"
                                id={`sub-act-${i}`}
                                label="Active"
                                checked={sub.isActive}
                                onChange={(e) => patchSubtitle(i, { isActive: e.target.checked })}
                              />
                              <Button size="sm" variant="outline-danger" type="button" onClick={() => removeSubtitle(i)}>
                                <FaTrash />
                              </Button>
                            </Col>
                          </Row>
                        </div>
                      ))
                    )}

                    <div className="d-flex justify-content-between align-items-center mb-2 mt-4">
                      <h6 className="mb-0">🔊 Audio Tracks / Dubbed Versions</h6>
                      <Button size="sm" variant="outline-info" type="button" onClick={addAudioTrack}>
                        <FaPlus className="me-1" /> Add Audio Track
                      </Button>
                    </div>
                    {audioTracks.length === 0 ? (
                      <div className="wv-empty mb-4">No additional audio tracks added.</div>
                    ) : (
                      audioTracks.map((t, i) => (
                        <div key={i} className="wv-row">
                          <Row className="g-2 align-items-end">
                            <Col md={3}>
                              <Form.Label className="small">Language</Form.Label>
                              <Select
                                {...selectProps}
                                options={LANGUAGE_OPTIONS}
                                placeholder="Select"
                                value={LANGUAGE_OPTIONS.find((o) => o.value === t.language) || null}
                                onChange={(o) => {
                                  const lang = (o as Opt)?.value || ''
                                  patchAudioTrack(i, { language: lang, languageCode: lang.toLowerCase().substring(0, 2), label: `${lang} Audio` })
                                }}
                              />
                            </Col>
                            <Col md={3}>
                              <Form.Label className="small">Label</Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="e.g. Hindi Dubbed"
                                value={t.label}
                                onChange={(e) => patchAudioTrack(i, { label: e.target.value })}
                              />
                            </Col>
                            <Col md={3}>
                              <Form.Label className="small">Audio File URL</Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="Enter audio track URL"
                                value={t.url}
                                onChange={(e) => patchAudioTrack(i, { url: e.target.value })}
                              />
                            </Col>
                            <Col md={3} className="d-flex align-items-center gap-3 justify-content-end">
                              <Form.Check
                                type="switch"
                                id={`aud-def-${i}`}
                                label="Default"
                                checked={t.isDefault}
                                onChange={(e) => patchAudioTrack(i, { isDefault: e.target.checked })}
                              />
                              <Form.Check
                                type="switch"
                                id={`aud-act-${i}`}
                                label="Active"
                                checked={t.isActive}
                                onChange={(e) => patchAudioTrack(i, { isActive: e.target.checked })}
                              />
                              <Button size="sm" variant="outline-danger" type="button" onClick={() => removeAudioTrack(i)}>
                                <FaTrash />
                              </Button>
                            </Col>
                          </Row>
                        </div>
                      ))
                    )}

                    <Row className="g-3 mt-2">
                      <Col md={6}>
                        <Form.Label>Default Subtitle Language</Form.Label>
                        {(() => {
                          const opts: Opt[] = subtitles.filter((s) => s.language).map((s) => ({ value: s.languageCode, label: s.language }))
                          return (
                            <Select
                              {...selectProps}
                              options={opts}
                              isClearable
                              placeholder="None (Subtitles Off)"
                              value={opts.find((o) => o.value === defaultSubtitleLanguage) || null}
                              onChange={(o) => setDefaultSubtitleLanguage((o as Opt)?.value || '')}
                            />
                          )
                        })()}
                      </Col>
                      <Col md={6}>
                        <Form.Label>Default Audio Language</Form.Label>
                        {(() => {
                          const opts: Opt[] = [
                            { value: 'en', label: 'English (Original)' },
                            ...audioTracks.filter((a) => a.language).map((a) => ({ value: a.languageCode, label: a.language })),
                          ]
                          return (
                            <Select
                              {...selectProps}
                              options={opts}
                              value={opts.find((o) => o.value === defaultAudioLanguage) || opts[0]}
                              onChange={(o) => setDefaultAudioLanguage((o as Opt).value)}
                            />
                          )
                        })()}
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ PRICING ============ */}
              {activeTab === 'pricing' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Pricing', 'Default price and country-wise overrides')}
                    <Row className="g-3">
                      <Col md={6}>
                        <div className="wv-toggle">
                          <div>
                            <strong>Free Video</strong>
                            <div className="text-muted small">Anyone can watch without purchase</div>
                          </div>
                          <Form.Check type="switch" id="free-switch" {...register('isFree')} />
                        </div>
                      </Col>
                      {!isFree && (
                        <Col md={6}>
                          <Form.Label>Default Price (INR)</Form.Label>
                          <div className="input-group">
                            <span className="input-group-text">₹</span>
                            <Form.Control type="number" min="0" {...register('defaultPrice')} />
                          </div>
                        </Col>
                      )}

                      <Col md={12}>
                        <h6 className="mt-2">Country-wise Pricing</h6>
                        <div className="position-relative mb-3">
                          <Form.Control
                            placeholder="🔎 Search country to add…"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                          />
                          {countrySearch && (
                            <div
                              className="position-absolute w-100 bg-white border rounded shadow"
                              style={{ zIndex: 50, maxHeight: 300, overflowY: 'auto' }}>
                              {filteredCountries.length === 0 ? (
                                <div className="p-3 text-muted text-center">No countries found</div>
                              ) : (
                                filteredCountries.slice(0, 20).map((country) => (
                                  <div
                                    key={country.code}
                                    className="p-2 d-flex align-items-center gap-2 border-bottom"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => addCountryPricing(country)}
                                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f3f4f6')}
                                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}>
                                    <span style={{ fontSize: '1.5rem' }}>{country.flag}</span>
                                    <div>
                                      <strong>{country.name}</strong>
                                      <small className="text-muted d-block">
                                        {country.code} • {country.currency} ({country.currencySymbol})
                                      </small>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>

                        {countryPricing.length === 0 ? (
                          <div className="wv-empty">No country pricing added. Search and add countries above.</div>
                        ) : (
                          countryPricing.map((cp, i) => {
                            const cd = COUNTRIES.find((c) => c.code === cp.countryCode)
                            return (
                              <div key={cp.countryCode} className="wv-row">
                                <Row className="align-items-center g-2">
                                  <Col md={5}>
                                    <div className="d-flex align-items-center gap-2">
                                      <span style={{ fontSize: '1.4rem' }}>{cd?.flag || '🏳️'}</span>
                                      <div>
                                        <strong>{cp.countryName}</strong>
                                        <small className="text-muted d-block">
                                          {cp.countryCode} • {cp.currency}
                                        </small>
                                      </div>
                                    </div>
                                  </Col>
                                  <Col md={3}>
                                    <div className="input-group input-group-sm">
                                      <span className="input-group-text">{cd?.currencySymbol || cp.currency}</span>
                                      <Form.Control
                                        type="number"
                                        size="sm"
                                        placeholder="Price"
                                        value={cp.price}
                                        onChange={(e) => updateCountryPricing(i, 'price', Number(e.target.value))}
                                      />
                                    </div>
                                  </Col>
                                  <Col md={3}>
                                    <Form.Check
                                      type="switch"
                                      id={`cp-${i}`}
                                      label="Active"
                                      checked={cp.isActive}
                                      onChange={(e) => updateCountryPricing(i, 'isActive', e.target.checked)}
                                    />
                                  </Col>
                                  <Col md={1} className="text-end">
                                    <Button size="sm" variant="outline-danger" type="button" onClick={() => removeCountryPricing(i)}>
                                      <FaTrash />
                                    </Button>
                                  </Col>
                                </Row>
                              </div>
                            )
                          })
                        )}
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ TAGS & GENRES ============ */}
              {activeTab === 'tags' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Tags & Genres', 'Type and press Enter to create new values')}
                    <Row className="g-3">
                      <Col md={6}>
                        <Form.Label>Genres</Form.Label>
                        {chipSelect(genres, setGenres, 'Select or type a genre', GENRE_OPTIONS)}
                      </Col>
                      <Col md={6}>
                        <Form.Label>Languages</Form.Label>
                        {chipSelect(languages, setLanguages, 'Select or type a language', LANGUAGE_OPTIONS)}
                      </Col>
                      <Col md={12}>
                        <Form.Label>Tags</Form.Label>
                        {chipSelect(tags, setTags, 'Type a tag and press Enter')}
                      </Col>
                    </Row>
                  </CardBody>
                </Card>
              )}

              {/* ============ CAST & CREW ============ */}
              {activeTab === 'castcrew' && (
                <Card className="wv-card">
                  <CardBody>
                    {sectionHeader('Cast & Crew', 'People involved in this title')}

                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="mb-0">Cast Members</h6>
                      <Button size="sm" variant="outline-primary" type="button" onClick={addCastMember}>
                        <FaPlus className="me-1" /> Add Cast
                      </Button>
                    </div>
                    {cast.length === 0 && <div className="wv-empty mb-3">No cast added.</div>}
                    {cast.map((m, i) => (
                      <div key={i} className="wv-row">
                        <Row className="g-2 align-items-center">
                          <Col md={1}>{avatar(m.image)}</Col>
                          <Col md={3}>
                            <Form.Control placeholder="Name" value={m.name} onChange={(e) => updateCastMember(i, 'name', e.target.value)} />
                          </Col>
                          <Col md={3}>
                            <Form.Control
                              placeholder="Role / Character"
                              value={m.role}
                              onChange={(e) => updateCastMember(i, 'role', e.target.value)}
                            />
                          </Col>
                          <Col md={4}>
                            <div className="d-flex gap-2">
                              <Form.Control placeholder="Image URL" value={m.image} onChange={(e) => updateCastMember(i, 'image', e.target.value)} />
                              <label className="btn btn-outline-secondary mb-0">
                                {castImageUploading === i ? <Spinner size="sm" /> : <FaUpload />}
                                <input
                                  type="file"
                                  accept="image/*"
                                  hidden
                                  onChange={(e) => {
                                    const f = e.target.files?.[0]
                                    if (f) handleCastImageUpload(i, f)
                                  }}
                                />
                              </label>
                            </div>
                          </Col>
                          <Col md={1} className="text-end">
                            <Button size="sm" variant="outline-danger" type="button" onClick={() => removeCastMember(i)}>
                              <FaTrash />
                            </Button>
                          </Col>
                        </Row>
                      </div>
                    ))}

                    <div className="d-flex justify-content-between align-items-center mb-2 mt-4">
                      <h6 className="mb-0">Crew Members</h6>
                      <Button size="sm" variant="outline-primary" type="button" onClick={addCrewMember}>
                        <FaPlus className="me-1" /> Add Crew
                      </Button>
                    </div>
                    {crew.length === 0 && <div className="wv-empty">No crew added.</div>}
                    {crew.map((m, i) => (
                      <div key={i} className="wv-row">
                        <Row className="g-2 align-items-center">
                          <Col md={1}>{avatar(m.image)}</Col>
                          <Col md={3}>
                            <Form.Control placeholder="Name" value={m.name} onChange={(e) => updateCrewMember(i, 'name', e.target.value)} />
                          </Col>
                          <Col md={3}>
                            <Form.Control
                              placeholder="Designation"
                              value={m.designation}
                              onChange={(e) => updateCrewMember(i, 'designation', e.target.value)}
                            />
                          </Col>
                          <Col md={4}>
                            <div className="d-flex gap-2">
                              <Form.Control placeholder="Image URL" value={m.image} onChange={(e) => updateCrewMember(i, 'image', e.target.value)} />
                              <label className="btn btn-outline-secondary mb-0">
                                {crewImageUploading === i ? <Spinner size="sm" /> : <FaUpload />}
                                <input
                                  type="file"
                                  accept="image/*"
                                  hidden
                                  onChange={(e) => {
                                    const f = e.target.files?.[0]
                                    if (f) handleCrewImageUpload(i, f)
                                  }}
                                />
                              </label>
                            </div>
                          </Col>
                          <Col md={1} className="text-end">
                            <Button size="sm" variant="outline-danger" type="button" onClick={() => removeCrewMember(i)}>
                              <FaTrash />
                            </Button>
                          </Col>
                        </Row>
                      </div>
                    ))}
                  </CardBody>
                </Card>
              )}

              {/* ============ SEASONS & EPISODES ============ */}
              {activeTab === 'episodes' && videoType === 'series' && (
                <Card className="wv-card">
                  <CardBody>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      {sectionHeader('Seasons & Episodes', 'Upload a video for every new episode before saving')}
                      <Button variant="primary" type="button" onClick={addSeason}>
                        <FaPlus className="me-1" /> Add Season
                      </Button>
                    </div>

                    {seasons.length === 0 && <div className="wv-empty">No seasons yet. Click “Add Season” to start.</div>}

                    {seasons.map((season, si) => (
                      <div key={si} className="wv-sub-card" style={{ background: '#fff', borderStyle: 'solid' }}>
                        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                          <div className="d-flex align-items-center gap-3">
                            <Badge bg="dark">Season {season.seasonNumber}</Badge>
                            <Form.Control
                              size="sm"
                              placeholder="Season title"
                              value={season.title}
                              onChange={(e) => updateSeason(si, 'title', e.target.value)}
                              style={{ width: 220 }}
                            />
                          </div>
                          <div className="d-flex align-items-center gap-3">
                            <div style={{ width: 170 }}>
                              <DatePicker
                                selected={season.releaseDate ? new Date(season.releaseDate) : null}
                                onChange={(d: Date | null) => updateSeason(si, 'releaseDate', d ? d.toISOString() : undefined)}
                                placeholderText="Release date"
                                dateFormat="dd MMM yyyy"
                                isClearable
                                className="form-control form-control-sm"
                              />
                            </div>
                            <Form.Check
                              type="switch"
                              id={`season-act-${si}`}
                              label="Active"
                              checked={season.isActive}
                              onChange={(e) => updateSeason(si, 'isActive', e.target.checked)}
                            />
                            <Button size="sm" variant="outline-danger" type="button" onClick={() => removeSeason(si)}>
                              <FaTrash />
                            </Button>
                          </div>
                        </div>

                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="text-muted">{season.episodes.length} episode(s)</span>
                          <Button size="sm" variant="outline-success" type="button" onClick={() => addEpisode(si)}>
                            <FaPlus className="me-1" /> Add Episode
                          </Button>
                        </div>

                        {season.episodes.map((ep, ei) => (
                          <div key={ei} className="wv-row">
                            <Row className="align-items-center g-2 mb-2">
                              <Col md={1}>
                                <Badge bg={ep.isFree ? 'success' : 'warning'}>E{ep.episodeNumber}</Badge>
                              </Col>
                              <Col md={4}>
                                <Form.Control
                                  size="sm"
                                  placeholder="Episode title"
                                  value={ep.title}
                                  onChange={(e) => updateEpisode(si, ei, 'title', e.target.value)}
                                />
                              </Col>
                              <Col md={2}>
                                <Form.Control
                                  size="sm"
                                  type="number"
                                  placeholder="Duration (sec)"
                                  value={ep.duration}
                                  onChange={(e) => updateEpisode(si, ei, 'duration', Number(e.target.value))}
                                />
                              </Col>
                              <Col md={3}>
                                <div className="d-flex align-items-center gap-2">
                                  <Form.Check
                                    type="switch"
                                    id={`edit-free-switch-${si}-${ei}`}
                                    label={ep.isFree ? 'Free' : 'Paid'}
                                    checked={ep.isFree}
                                    onChange={(e) => updateEpisode(si, ei, 'isFree', e.target.checked)}
                                    className="text-nowrap"
                                  />
                                  {!ep.isFree && (
                                    <Form.Control
                                      size="sm"
                                      type="number"
                                      min={0}
                                      placeholder="Price"
                                      value={ep.price}
                                      style={{ width: 80 }}
                                      onChange={(e) => updateEpisode(si, ei, 'price', Number(e.target.value))}
                                    />
                                  )}
                                </div>
                              </Col>
                              <Col md={2} className="text-end d-flex justify-content-end align-items-center gap-2">
                                <Form.Check
                                  type="switch"
                                  id={`ep-act-${si}-${ei}`}
                                  title="Active"
                                  checked={ep.isActive}
                                  onChange={(e) => updateEpisode(si, ei, 'isActive', e.target.checked)}
                                />
                                <Button size="sm" variant="outline-danger" type="button" onClick={() => removeEpisode(si, ei)}>
                                  <FaTrash />
                                </Button>
                              </Col>
                            </Row>
                            <Row className="align-items-center">
                              <Col md={9}>
                                <CloudflareVideoUploader
                                  onUploadComplete={(uid: string, url: string) => handleEpisodeUploaded(si, ei, uid, url)}
                                  uploadType="episode"
                                  videoType="series"
                                  existingUid=""
                                />
                              </Col>
                              <Col md={3}>
                                {ep.videoUrl && (
                                  <div>
                                    <small className="text-success d-block">✅ Video uploaded</small>
                                    {ep.downloadUrl && (
                                      <small className="text-muted d-block text-truncate" style={{ maxWidth: 200 }} title={ep.downloadUrl}>
                                        ⬇️ {ep.downloadUrl.substring(0, 40)}...
                                      </small>
                                    )}
                                  </div>
                                )}
                              </Col>
                            </Row>
                          </div>
                        ))}
                      </div>
                    ))}
                  </CardBody>
                </Card>
              )}

              {/* ============ VISIBILITY SCHEDULE ============ */}
              {activeTab === 'schedule' && (
                <Card className="wv-card">
                  <CardBody>
                    <div className="d-flex justify-content-between align-items-start">
                      {sectionHeader('Visibility Schedule', 'Make this video time-limited')}
                      <Form.Check
                        type="switch"
                        id="schedule-toggle"
                        label="Enable"
                        checked={isScheduled}
                        onChange={(e) => setIsScheduled(e.target.checked)}
                      />
                    </div>

                    {!isScheduled ? (
                      <div className="wv-empty">Schedule is off — the video stays visible until you change its status.</div>
                    ) : (
                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Label>📆 Visible From</Form.Label>
                          <DatePicker
                            selected={visibleFrom}
                            onChange={(d: Date | null) => setVisibleFrom(d)}
                            showTimeSelect
                            timeIntervals={15}
                            dateFormat="dd MMM yyyy, hh:mm aa"
                            placeholderText="Select start date & time"
                            isClearable
                            selectsStart
                            startDate={visibleFrom}
                            endDate={visibleUntil}
                            className="form-control"
                          />
                          <Form.Text className="text-muted">Video becomes visible from this date/time</Form.Text>
                        </Col>
                        <Col md={6}>
                          <Form.Label>📆 Visible Until (Expiry)</Form.Label>
                          <DatePicker
                            selected={visibleUntil}
                            onChange={(d: Date | null) => setVisibleUntil(d)}
                            showTimeSelect
                            timeIntervals={15}
                            dateFormat="dd MMM yyyy, hh:mm aa"
                            placeholderText="Select expiry date & time"
                            isClearable
                            selectsEnd
                            startDate={visibleFrom}
                            endDate={visibleUntil}
                            minDate={visibleFrom || undefined}
                            className="form-control"
                          />
                          <Form.Text className="text-muted">Video is hidden after this date/time</Form.Text>
                        </Col>
                        <Col md={12}>
                          <div className="wv-toggle">
                            <div>
                              <strong>🗑️ Auto-delete on expiry</strong>
                              <div className="text-danger small">Warning: the video will be permanently deleted after expiry</div>
                            </div>
                            <Form.Check
                              type="switch"
                              id="auto-delete"
                              checked={autoDeleteOnExpiry}
                              onChange={(e) => setAutoDeleteOnExpiry(e.target.checked)}
                            />
                          </div>
                        </Col>
                        {visibleFrom && visibleUntil && (
                          <Col md={12}>
                            <div className="alert alert-info mb-0">
                              <strong>Preview:</strong> visible from <Badge bg="success">{visibleFrom.toLocaleString()}</Badge> to{' '}
                              <Badge bg="danger">{visibleUntil.toLocaleString()}</Badge>
                              {autoDeleteOnExpiry && <span className="text-danger ms-2">(auto-deleted after expiry)</span>}
                            </div>
                          </Col>
                        )}
                      </Row>
                    )}
                  </CardBody>
                </Card>
              )}

              {/* Sticky action bar */}
              <div className="wv-actions">
                <Button variant="light" type="button" onClick={() => router.back()}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? (
                    <>
                      <Spinner size="sm" className="me-2" /> Saving…
                    </>
                  ) : (
                    <>
                      <FaSave className="me-2" /> Save Changes
                    </>
                  )}
                </Button>
              </div>
            </Col>
          </Row>
        </div>
      </Form>
    </div>
  )
}

export default VideoEdit
