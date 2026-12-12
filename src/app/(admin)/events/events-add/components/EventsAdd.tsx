'use client'

import { useCreateEventsMutation } from '@/store/eventsApi'
import { useGetEventCategoriesQuery, IEventCategory } from '@/store/eventCategoryApi'
import { useGetActiveParticipationTypesQuery } from '@/store/eventParticipationTypeApi'
import { useGetActiveEventTypesQuery } from '@/store/eventTypeApi'
import { useUploadSingleMutation } from '@/store/uploadApi'
// ⚠️ ADJUST THESE 2 IMPORTS to your real section API files / hook names

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { Button, Col, Row, Spinner, Toast, ToastContainer, ProgressBar } from 'react-bootstrap'
import * as yup from 'yup'
import { yupResolver } from '@hookform/resolvers/yup'
import { useForm } from 'react-hook-form'
import CloudflareVideoUploader from '@/components/CloudflareVideoUploader'
import './event-form.css'
import { useGetSectionDividersQuery, useGetSectionTitlesQuery } from '@/store/sectionSettingsApi'

// Seat Type Interface
interface ISeatType {
  name: string
  price: number
  totalSeats: number
  availableSeats: number
}

// Event Pass Interface - grants access to ALL days of a multi-day event
interface IEventPass {
  name: string
  price: number
  totalPasses: number
  availablePasses: number
  maxPassesPerPerson: number
  foodIncluded: boolean
  parkingAvailable: boolean
  description: string
}

const schema = yup.object().shape({
  title: yup.string().required('Please enter title'),
  shortDesc: yup.string().max(300, 'Max 300 characters').optional(),
  description: yup.string().required('Please enter description'),
  eventType: yup.string().required('Please select event type'),
  category: yup.string().required('Please select category'),
  categoryId: yup.string().optional(),
  eventLanguage: yup.string().required('Please select language'),
  startDate: yup.string().required('Start date required'),
  endDate: yup.string().required('End date required'),
  startTime: yup.string().required('Start time required'),
  endTime: yup.string().required('End time required'),
  status: yup.string().required('Status required'),
  venueName: yup.string().required('Venue name required'),
  address: yup.string().required('Address required'),
  city: yup.string().required('City required'),
  state: yup.string().required('State required'),
  postalCode: yup.string().required('Postal code required'),
  latitude: yup.number().nullable(),
  longitude: yup.number().nullable(),
  ticketPrice: yup.number().typeError('Enter valid price').required('Ticket price required'),
  totalSeats: yup.number().typeError('Enter valid number').required('Total seats required'),
  availableSeats: yup.number().typeError('Enter valid number').required('Available seats required'),
  maxTicketsPerPerson: yup.number().typeError('Enter valid number').default(10),

  // ===== Home page placement =====
  homeSection: yup.string().optional(), // SectionDivider _id or ''
  homeSectionTitle: yup.string().optional(), // SectionTitle _id or ''
  sectionType: yup.string().oneOf(['vertical', 'horizontal']).default('vertical'),
  order: yup.number().typeError('Enter valid number').min(0, 'Cannot be negative').default(0),
  homeBanner: yup.boolean().default(false),

  isScheduled: yup.boolean().default(false),
  visibleFrom: yup.string().when('isScheduled', {
    is: true,
    then: (schema) => schema.required('Visible from date is required'),
    otherwise: (schema) => schema.optional().nullable(),
  }),
  visibleUntil: yup.string().when('isScheduled', {
    is: true,
    then: (schema) => schema.required('Visible until date is required'),
    otherwise: (schema) => schema.optional().nullable(),
  }),
  autoDeleteOnExpiry: yup.boolean().default(false),
  isGovernmentEvent: yup.boolean().default(false),
})

type FormValues = yup.InferType<typeof schema> & {
  posterImage?: string
}

// Tabs: which form fields belong to which tab (used for the red error dot)
const TABS = [
  {
    key: 'basic',
    label: 'Basic info',
    icon: '📝',
    fields: ['title', 'shortDesc', 'description', 'eventType', 'category', 'eventLanguage', 'status'],
  },
  { key: 'media', label: 'Media', icon: '🖼️', fields: [] as string[] },
  {
    key: 'when',
    label: 'Date & venue',
    icon: '📅',
    fields: [
      'startDate',
      'endDate',
      'startTime',
      'endTime',
      'isScheduled',
      'visibleFrom',
      'visibleUntil',
      'venueName',
      'address',
      'city',
      'state',
      'postalCode',
    ],
  },
  { key: 'tickets', label: 'Tickets', icon: '🎟️', fields: ['ticketPrice', 'totalSeats', 'availableSeats', 'maxTicketsPerPerson'] },
  { key: 'people', label: 'People', icon: '🎤', fields: [] as string[] },
  { key: 'home', label: 'Home page', icon: '🏠', fields: ['homeSection', 'homeSectionTitle', 'sectionType', 'order', 'homeBanner'] },
]

const LANGUAGES = ['English', 'Hindi', 'Telugu', 'Malayalam', 'Tamil', 'Kannada', 'Bengali', 'Marathi', 'Gujarati', 'Punjabi', 'Other']

// Works for both { title } and { name } shaped section documents
const labelOf = (item: any): string => item?.title || item?.name || item?._id

const EventsAdd = () => {
  const [activeTab, setActiveTab] = useState('basic')
  const [poster, setPoster] = useState<File | null>(null)
  const [verticalPoster, setVerticalPoster] = useState<File | null>(null)
  const [videoUrl, setVideoUrl] = useState('')
  const [cloudflareVideoUid, setCloudflareVideoUid] = useState('')
  const router = useRouter()

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)

  // Upload loading states
  const [isUploadingPoster, setIsUploadingPoster] = useState(false)
  const [isUploadingVerticalPoster, setIsUploadingVerticalPoster] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStatus, setUploadStatus] = useState('')

  // Seat Types state
  const [seatTypes, setSeatTypes] = useState<ISeatType[]>([{ name: 'Normal', price: 0, totalSeats: 0, availableSeats: 0 }])

  // Event Passes state (multi-day access)
  const [eventPasses, setEventPasses] = useState<IEventPass[]>([])

  // Participation type - single selection from admin-managed list
  const [selectedParticipationType, setSelectedParticipationType] = useState<string>('')

  // Dropdown data
  const { data: eventCategoriesData = [], isLoading: categoriesLoading } = useGetEventCategoriesQuery()
  const { data: participationTypes = [], isLoading: participationTypesLoading } = useGetActiveParticipationTypesQuery()
  const { data: eventTypes = [], isLoading: eventTypesLoading } = useGetActiveEventTypesQuery()
  const { data: sectionDividers = [], isLoading: sectionsLoading } = useGetSectionDividersQuery()
  const { data: sectionTitles = [], isLoading: sectionTitlesLoading } = useGetSectionTitlesQuery()
  const [uploadSingle] = useUploadSingleMutation()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      eventLanguage: 'English',
      status: 'upcoming',
      maxTicketsPerPerson: 10,
      shortDesc: '',
      homeSection: '',
      homeSectionTitle: '',
      sectionType: 'vertical',
      order: 0,
      homeBanner: false,
      isScheduled: false,
      autoDeleteOnExpiry: false,
      isGovernmentEvent: false,
    },
  })

  const shortDescLength = (watch('shortDesc') || '').length

  // is-invalid class helper
  const inv = (name: keyof FormValues) => (errors[name] ? 'is-invalid' : '')

  // Red dot on a tab when any of its fields has an error
  const tabHasError = (fields: string[]) => fields.some((f) => (errors as any)[f])

  // Add seat type
  const addSeatType = () => {
    setSeatTypes([...seatTypes, { name: '', price: 0, totalSeats: 0, availableSeats: 0 }])
  }

  // Remove seat type
  const removeSeatType = (index: number) => {
    if (seatTypes.length > 1) {
      setSeatTypes(seatTypes.filter((_, i) => i !== index))
    }
  }

  // Handle seat type change
  const handleSeatTypeChange = (index: number, field: keyof ISeatType, value: string | number) => {
    setSeatTypes((prev) => {
      const updated = [...prev]
      if (field === 'name') {
        updated[index] = { ...updated[index], [field]: value as string }
      } else {
        updated[index] = { ...updated[index], [field]: Number(value) }
        // Auto-set availableSeats to totalSeats for new entries
        if (field === 'totalSeats') {
          updated[index].availableSeats = Number(value)
        }
      }
      return updated
    })
  }

  // === EVENT PASSES ===
  const addEventPass = () => {
    setEventPasses((prev) => [
      ...prev,
      {
        name: '',
        price: 0,
        totalPasses: 0,
        availablePasses: 0,
        maxPassesPerPerson: 5,
        foodIncluded: false,
        parkingAvailable: false,
        description: '',
      },
    ])
  }

  const removeEventPass = (index: number) => {
    setEventPasses((prev) => prev.filter((_, i) => i !== index))
  }

  const handleEventPassChange = (index: number, field: keyof IEventPass, value: string | number | boolean) => {
    setEventPasses((prev) => {
      const updated = [...prev]
      if (field === 'name' || field === 'description') {
        updated[index] = { ...updated[index], [field]: value as string }
      } else if (field === 'foodIncluded' || field === 'parkingAvailable') {
        updated[index] = { ...updated[index], [field]: !!value }
      } else {
        const numValue = Number(value)
        updated[index] = { ...updated[index], [field]: numValue }
        // Auto-sync availablePasses with totalPasses for fresh passes
        if (field === 'totalPasses') {
          updated[index].availablePasses = numValue
        }
      }
      return updated
    })
  }

  // Performers
  const [performers, setPerformers] = useState<{ name: string; type: string; bio: string; image: File | null }[]>([
    { name: '', type: '', bio: '', image: null },
  ])

  const addPerformer = () => {
    setPerformers([...performers, { name: '', type: '', bio: '', image: null }])
  }

  const handleChange = (index: number, field: keyof (typeof performers)[number], value: any) => {
    setPerformers((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  // Organizers
  const [organizers, setOrganizers] = useState<{ name: string; email: string; phone: string; logo: File | null }[]>([
    { name: '', email: '', phone: '', logo: null },
  ])

  const addOrganizers = () => {
    setOrganizers((prev) => [...prev, { name: '', email: '', phone: '', logo: null }])
  }

  const handleChangeOrganizers = (index: number, field: keyof (typeof organizers)[number], value: any) => {
    setOrganizers((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const [createEvents, { isLoading }] = useCreateEventsMutation()

  // Toast trigger
  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  // Upload helper: '' when no file, throws if upload fails (no blob URLs saved in DB)
  const uploadFile = async (file: File | null) => (file ? await uploadSingle(file).unwrap() : '')

  const onSubmit = async (values: FormValues) => {
    // Horizontal poster is required (checked here because the input lives in another tab)
    if (!poster) {
      setActiveTab('media')
      showMessage('Horizontal poster is required', 'error')
      return
    }

    try {
      setIsSubmitting(true)
      setUploadProgress(10)

      // Horizontal poster
      setIsUploadingPoster(true)
      setUploadStatus('Uploading horizontal poster...')
      const posterImageUrl = await uploadFile(poster)
      setIsUploadingPoster(false)
      setUploadProgress(25)

      // Vertical poster
      let verticalPosterUrl = ''
      if (verticalPoster) {
        setIsUploadingVerticalPoster(true)
        setUploadStatus('Uploading vertical poster...')
        verticalPosterUrl = await uploadFile(verticalPoster)
        setIsUploadingVerticalPoster(false)
      }
      setUploadProgress(40)

      // Performer images + organizer logos
      setUploadStatus('Uploading performer & organizer images...')
      const performersPayload = await Promise.all(
        performers
          .filter((p) => p.name.trim() !== '')
          .map(async (p) => ({ name: p.name, type: p.type || 'artist', bio: p.bio, image: await uploadFile(p.image) })),
      )
      const organizersPayload = await Promise.all(
        organizers
          .filter((o) => o.name.trim() !== '')
          .map(async (o) => ({ name: o.name, email: o.email, phone: o.phone, logo: await uploadFile(o.logo) })),
      )

      setUploadProgress(70)
      setUploadStatus('Creating event...')

      // Find categoryId from selected category name
      const selectedCat = eventCategoriesData.find((cat: IEventCategory) => cat.name === values.category)

      // Filter out empty seat types / passes
      const validSeatTypes = seatTypes.filter((st) => st.name.trim() !== '' && st.totalSeats > 0)
      const validEventPasses = eventPasses.filter((ep) => ep.name.trim() !== '' && ep.totalPasses > 0)

      const payload = {
        ...values,
        categoryId: selectedCat?._id || undefined,
        location: {
          venueName: values.venueName,
          address: values.address,
          city: values.city,
          state: values.state,
          postalCode: values.postalCode,
          latitude: values.latitude || 0,
          longitude: values.longitude || 0,
        },
        posterImage: posterImageUrl,
        verticalPoster: verticalPosterUrl,
        videoUrl: videoUrl,
        cloudflareVideoUid: cloudflareVideoUid,
        seatTypes: validSeatTypes,
        eventPasses: validEventPasses,
        eventCategories: selectedParticipationType ? [selectedParticipationType] : [],
        performers: performersPayload,
        organizers: organizersPayload,
        isActive: true,
        isGovernmentEvent: values.isGovernmentEvent || false, // Government events have fixed 10% platform fee
        // Home page placement ("" -> backend converts to null)
        shortDesc: values.shortDesc || '',
        homeSection: values.homeSection || '',
        homeSectionTitle: values.homeSectionTitle || '',
        sectionType: values.sectionType || 'vertical',
        order: Number(values.order) || 0,
        homeBanner: !!values.homeBanner,
        // Visibility Schedule
        isScheduled: values.isScheduled,
        visibleFrom: values.isScheduled && values.visibleFrom ? new Date(values.visibleFrom).toISOString() : undefined,
        visibleUntil: values.isScheduled && values.visibleUntil ? new Date(values.visibleUntil).toISOString() : undefined,
        autoDeleteOnExpiry: values.isScheduled ? values.autoDeleteOnExpiry : false,
      }

      setUploadProgress(90)
      await createEvents(payload as any).unwrap()

      setUploadProgress(100)
      setUploadStatus('')
      showMessage('Event added successfully!', 'success')
      reset()
      setPoster(null)
      setVerticalPoster(null)
      setVideoUrl('')
      setCloudflareVideoUid('')
      setSeatTypes([{ name: 'Normal', price: 0, totalSeats: 0, availableSeats: 0 }])
      setEventPasses([])
      setPerformers([{ name: '', type: '', bio: '', image: null }])
      setOrganizers([{ name: '', email: '', phone: '', logo: null }])
      setSelectedParticipationType('')

      setTimeout(() => {
        router.push('/events/events-list')
      }, 1500)
    } catch (err) {
      console.error('Error:', err)
      setUploadStatus('')
      setUploadProgress(0)
      setIsUploadingPoster(false)
      setIsUploadingVerticalPoster(false)
      showMessage('Failed to add event. Please check the details and try again.', 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  // On validation error: jump to the first tab that has an error
  const onInvalid = (errs: any) => {
    const firstBad = TABS.find((t) => t.fields.some((f) => errs[f]))
    if (firstBad) setActiveTab(firstBad.key)
    showMessage('Please fix the highlighted fields', 'error')
  }

  const isUploading = isSubmitting || isLoading
  const tabIndex = TABS.findIndex((t) => t.key === activeTab)
  // Hidden tabs stay mounted so state and uploads are never lost
  const panel = (key: string) => (activeTab === key ? 'ev-panel' : 'd-none')

  return (
    <>
      <form className="ev-form" onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
        <div className="container">
          {/* ===== Tabs ===== */}
          <nav className="ev-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={activeTab === t.key}
                className={`ev-tab ${activeTab === t.key ? 'active' : ''}`}
                onClick={() => setActiveTab(t.key)}>
                <span>{t.icon}</span>
                {t.label}
                {tabHasError(t.fields) && <span className="ev-dot" />}
              </button>
            ))}
          </nav>

          {/* ================= BASIC INFO ================= */}
          <div className={panel('basic')}>
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">Event details</h5>
                  <p className="ev-card-sub">What attendees see first</p>
                </div>
              </div>
              <Row className="g-3">
                <Col lg={12}>
                  <label className="form-label">Event name *</label>
                  <input type="text" {...register('title')} className={`form-control ${inv('title')}`} placeholder="e.g. Sunburn Arena Pune" />
                  {errors.title && <small className="ev-error">{errors.title.message}</small>}
                </Col>

                <Col lg={12}>
                  <label className="form-label">
                    Short description <span className="ev-counter">{shortDescLength}/300</span>
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    {...register('shortDesc')}
                    className={`form-control ${inv('shortDesc')}`}
                    placeholder="One line shown on cards"
                  />
                  {errors.shortDesc && <small className="ev-error">{errors.shortDesc.message}</small>}
                </Col>

                <Col lg={12}>
                  <label className="form-label">Description *</label>
                  <textarea {...register('description')} className={`form-control ${inv('description')}`} rows={4} />
                  {errors.description && <small className="ev-error">{errors.description.message}</small>}
                </Col>

                {/* Event Type (admin-managed via Events → Event Types CRUD) */}
                <Col lg={6}>
                  <label className="form-label">Event type *</label>
                  <select {...register('eventType')} className={`form-select ${inv('eventType')}`} disabled={eventTypesLoading}>
                    <option value="">{eventTypesLoading ? 'Loading...' : '-- Select --'}</option>
                    {eventTypes.map((et) => (
                      <option key={et._id} value={et.title}>
                        {et.title}
                      </option>
                    ))}
                  </select>
                  {eventTypes.length === 0 && !eventTypesLoading && (
                    <small className="ev-hint">
                      No event types found. Admin can add them in <strong>Events → Event Types</strong>.
                    </small>
                  )}
                  {errors.eventType && <small className="ev-error">{errors.eventType.message}</small>}
                </Col>

                <Col lg={6}>
                  <label className="form-label">Category *</label>
                  <select {...register('category')} className={`form-select ${inv('category')}`}>
                    <option value="">-- Select Category --</option>
                    {categoriesLoading ? (
                      <option disabled>Loading categories...</option>
                    ) : (
                      eventCategoriesData.map((cat: IEventCategory) => (
                        <option key={cat._id} value={cat.name}>
                          {cat.name}
                        </option>
                      ))
                    )}
                  </select>
                  {errors.category && <small className="ev-error">{errors.category.message}</small>}
                </Col>

                <Col lg={6}>
                  <label className="form-label">Language *</label>
                  <select {...register('eventLanguage')} className={`form-select ${inv('eventLanguage')}`}>
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                  {errors.eventLanguage && <small className="ev-error">{errors.eventLanguage.message}</small>}
                </Col>

                <Col lg={6}>
                  <label className="form-label">Status *</label>
                  <select {...register('status')} className={`form-select ${inv('status')}`}>
                    <option value="">-- Select --</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="ongoing">Ongoing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  {errors.status && <small className="ev-error">{errors.status.message}</small>}
                </Col>

                {/* Government Event Option */}
                <Col lg={12}>
                  <div className={`ev-toggle ${watch('isGovernmentEvent') ? 'on' : ''}`}>
                    <div>
                      <p className="ev-toggle-title">🏛️ Government event</p>
                      <p className="ev-toggle-sub">Government events have a fixed 10% platform fee instead of the standard rate.</p>
                      {watch('isGovernmentEvent') && <span className="ev-chip mt-2">✓ Fixed 10% platform fee applied</span>}
                    </div>
                    <div className="form-check form-switch m-0 p-0">
                      <input type="checkbox" className="form-check-input" id="isGovernmentEvent" {...register('isGovernmentEvent')} />
                    </div>
                  </div>
                </Col>
              </Row>
            </section>
          </div>

          {/* ================= MEDIA ================= */}
          <div className={panel('media')}>
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">Posters</h5>
                  <p className="ev-card-sub">Horizontal poster is required. Vertical poster is used for vertical cards.</p>
                </div>
              </div>
              <Row className="g-3">
                <Col md={6}>
                  <label className="form-label">Horizontal poster *</label>
                  <input type="file" className="form-control" accept="image/*" onChange={(e) => setPoster(e.target.files?.[0] || null)} />
                  {poster && <span className="ev-chip mt-2">✓ {poster.name}</span>}
                  {isUploadingPoster && <small className="ev-hint">Uploading...</small>}
                </Col>
                <Col md={6}>
                  <label className="form-label">Vertical poster</label>
                  <input type="file" className="form-control" accept="image/*" onChange={(e) => setVerticalPoster(e.target.files?.[0] || null)} />
                  {verticalPoster && <span className="ev-chip mt-2">✓ {verticalPoster.name}</span>}
                  {isUploadingVerticalPoster && <small className="ev-hint">Uploading...</small>}
                </Col>
              </Row>
            </section>

            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">🎬 Event video</h5>
                  <p className="ev-card-sub">Optional trailer, uploaded to Cloudflare Stream</p>
                </div>
              </div>
              {videoUrl && <span className="ev-chip mb-3">✓ Current video: {videoUrl.substring(0, 50)}...</span>}
              <CloudflareVideoUploader
                onUploadComplete={(uid: string, url: string) => {
                  setVideoUrl(url)
                  setCloudflareVideoUid(uid)
                }}
                uploadType="trailer"
                existingUid={cloudflareVideoUid}
              />
            </section>
          </div>

          {/* ================= DATE & VENUE ================= */}
          <div className={panel('when')}>
            <section className="ev-card">
              <div className="ev-card-head">
                <h5 className="ev-card-title">Date and time</h5>
              </div>
              <Row className="g-3">
                <Col md={3} sm={6}>
                  <label className="form-label">Start date *</label>
                  <input type="date" {...register('startDate')} className={`form-control ${inv('startDate')}`} />
                  {errors.startDate && <small className="ev-error">{errors.startDate.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">End date *</label>
                  <input type="date" {...register('endDate')} min={watch('startDate') || undefined} className={`form-control ${inv('endDate')}`} />
                  {errors.endDate && <small className="ev-error">{errors.endDate.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">Start time *</label>
                  <input type="time" {...register('startTime')} className={`form-control ${inv('startTime')}`} />
                  {errors.startTime && <small className="ev-error">{errors.startTime.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">End time *</label>
                  <input type="time" {...register('endTime')} className={`form-control ${inv('endTime')}`} />
                  {errors.endTime && <small className="ev-error">{errors.endTime.message}</small>}
                </Col>
              </Row>
            </section>

            <section className="ev-card">
              <div className="ev-card-head">
                <h5 className="ev-card-title">Venue</h5>
              </div>
              <Row className="g-3">
                <Col lg={6}>
                  <label className="form-label">Venue name *</label>
                  <input type="text" {...register('venueName')} className={`form-control ${inv('venueName')}`} />
                  {errors.venueName && <small className="ev-error">{errors.venueName.message}</small>}
                </Col>
                <Col lg={6}>
                  <label className="form-label">Address *</label>
                  <input type="text" {...register('address')} className={`form-control ${inv('address')}`} />
                  {errors.address && <small className="ev-error">{errors.address.message}</small>}
                </Col>
                <Col lg={4}>
                  <label className="form-label">City *</label>
                  <input type="text" {...register('city')} className={`form-control ${inv('city')}`} />
                  {errors.city && <small className="ev-error">{errors.city.message}</small>}
                </Col>
                <Col lg={4}>
                  <label className="form-label">State *</label>
                  <input type="text" {...register('state')} className={`form-control ${inv('state')}`} />
                  {errors.state && <small className="ev-error">{errors.state.message}</small>}
                </Col>
                <Col lg={4}>
                  <label className="form-label">Postal code *</label>
                  <input type="text" {...register('postalCode')} className={`form-control ${inv('postalCode')}`} />
                  {errors.postalCode && <small className="ev-error">{errors.postalCode.message}</small>}
                </Col>
              </Row>
            </section>

            {/* Visibility Schedule */}
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">📅 Visibility schedule</h5>
                  <p className="ev-card-sub">For time-limited events: set when the event is visible and when it expires</p>
                </div>
              </div>
              <div className={`ev-toggle ${watch('isScheduled') ? 'on' : ''}`}>
                <div>
                  <p className="ev-toggle-title">Enable schedule</p>
                  <p className="ev-toggle-sub">When off, the event is visible as soon as it is active.</p>
                </div>
                <div className="form-check form-switch m-0 p-0">
                  <input type="checkbox" className="form-check-input" id="isScheduled" {...register('isScheduled')} />
                </div>
              </div>

              {watch('isScheduled') && (
                <Row className="g-3 mt-1">
                  <Col md={6}>
                    <label className="form-label">Visible from *</label>
                    <input type="datetime-local" className={`form-control ${inv('visibleFrom')}`} {...register('visibleFrom')} />
                    {errors.visibleFrom && <small className="ev-error">{errors.visibleFrom.message}</small>}
                    <small className="ev-hint">Event becomes visible from this date and time</small>
                  </Col>
                  <Col md={6}>
                    <label className="form-label">Visible until (expiry) *</label>
                    <input
                      type="datetime-local"
                      className={`form-control ${inv('visibleUntil')}`}
                      {...register('visibleUntil')}
                      min={watch('visibleFrom') || undefined}
                    />
                    {errors.visibleUntil && <small className="ev-error">{errors.visibleUntil.message}</small>}
                    <small className="ev-hint">Event is hidden after this date and time</small>
                  </Col>
                  <Col md={12}>
                    <div className={`ev-toggle ${watch('autoDeleteOnExpiry') ? 'on' : ''}`}>
                      <div>
                        <p className="ev-toggle-title">🗑️ Auto-delete on expiry</p>
                        <p className="ev-toggle-sub text-danger">Warning: the event will be permanently deleted after it expires.</p>
                      </div>
                      <div className="form-check form-switch m-0 p-0">
                        <input type="checkbox" className="form-check-input" id="autoDeleteOnExpiry" {...register('autoDeleteOnExpiry')} />
                      </div>
                    </div>
                  </Col>
                  {watch('visibleFrom') && watch('visibleUntil') && (
                    <Col md={12}>
                      <div className="alert alert-info mb-0">
                        Visible from <strong>{new Date(watch('visibleFrom')!).toLocaleString()}</strong> to{' '}
                        <strong>{new Date(watch('visibleUntil')!).toLocaleString()}</strong>
                        {watch('autoDeleteOnExpiry') && <span className="text-danger ms-2 fw-bold">(auto-deleted after expiry)</span>}
                      </div>
                    </Col>
                  )}
                </Row>
              )}
            </section>
          </div>

          {/* ================= TICKETS ================= */}
          <div className={panel('tickets')}>
            <section className="ev-card">
              <div className="ev-card-head">
                <h5 className="ev-card-title">Ticket basics</h5>
              </div>
              <Row className="g-3">
                <Col md={3} sm={6}>
                  <label className="form-label">Base ticket price *</label>
                  <input type="number" {...register('ticketPrice')} className={`form-control ${inv('ticketPrice')}`} placeholder="0" />
                  {errors.ticketPrice && <small className="ev-error">{errors.ticketPrice.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">Total seats *</label>
                  <input type="number" {...register('totalSeats')} className={`form-control ${inv('totalSeats')}`} placeholder="100" />
                  {errors.totalSeats && <small className="ev-error">{errors.totalSeats.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">Available seats *</label>
                  <input type="number" {...register('availableSeats')} className={`form-control ${inv('availableSeats')}`} placeholder="100" />
                  {errors.availableSeats && <small className="ev-error">{errors.availableSeats.message}</small>}
                </Col>
                <Col md={3} sm={6}>
                  <label className="form-label">Max tickets per person</label>
                  <input type="number" {...register('maxTicketsPerPerson')} className={`form-control ${inv('maxTicketsPerPerson')}`} />
                  {errors.maxTicketsPerPerson && <small className="ev-error">{errors.maxTicketsPerPerson.message}</small>}
                </Col>
              </Row>
            </section>

            {/* Seat Types */}
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">Seat types</h5>
                  <p className="ev-card-sub">VIP, VVIP, Normal, etc. Skip if you only have one ticket price.</p>
                </div>
                <button type="button" className="ev-btn-add" onClick={addSeatType}>
                  + Add seat type
                </button>
              </div>
              {seatTypes.map((seatType, index) => (
                <div className="ev-row-card" key={`seatType-${index}`}>
                  <Row className="g-3 align-items-end">
                    <Col lg={4} md={6}>
                      <label className="form-label">Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={seatType.name}
                        onChange={(e) => handleSeatTypeChange(index, 'name', e.target.value)}
                        placeholder="e.g. VIP, VVIP, Normal"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Price</label>
                      <input
                        type="number"
                        className="form-control"
                        value={seatType.price}
                        onChange={(e) => handleSeatTypeChange(index, 'price', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Total seats</label>
                      <input
                        type="number"
                        className="form-control"
                        value={seatType.totalSeats}
                        onChange={(e) => handleSeatTypeChange(index, 'totalSeats', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={3} md={6} sm={6}>
                      <label className="form-label">Available seats</label>
                      <input
                        type="number"
                        className="form-control"
                        value={seatType.availableSeats}
                        onChange={(e) => handleSeatTypeChange(index, 'availableSeats', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={1} md={6} sm={6}>
                      {seatTypes.length > 1 && (
                        <button type="button" className="ev-btn-remove" onClick={() => removeSeatType(index)} aria-label="Remove seat type">
                          ✕
                        </button>
                      )}
                    </Col>
                  </Row>
                </div>
              ))}
            </section>

            {/* Event Passes - Multi-day access */}
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">🎟️ Event passes (multi-day access)</h5>
                  <p className="ev-card-sub">Optional. A pass grants access to all days. Add tiers like Silver, Gold, Platinum.</p>
                </div>
                <button type="button" className="ev-btn-add" onClick={addEventPass}>
                  + Add pass
                </button>
              </div>
              {eventPasses.length === 0 && <p className="ev-card-sub mb-0">No passes yet. Leave empty if this event has no multi-day passes.</p>}
              {eventPasses.map((pass, index) => (
                <div className="ev-row-card" key={`eventPass-${index}`}>
                  <Row className="g-3 align-items-end">
                    <Col lg={3} md={6}>
                      <label className="form-label">Pass name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={pass.name}
                        onChange={(e) => handleEventPassChange(index, 'name', e.target.value)}
                        placeholder="e.g. Gold Pass, Season Pass"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Price</label>
                      <input
                        type="number"
                        className="form-control"
                        value={pass.price}
                        onChange={(e) => handleEventPassChange(index, 'price', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Total passes</label>
                      <input
                        type="number"
                        className="form-control"
                        value={pass.totalPasses}
                        onChange={(e) => handleEventPassChange(index, 'totalPasses', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Available</label>
                      <input
                        type="number"
                        className="form-control"
                        value={pass.availablePasses}
                        onChange={(e) => handleEventPassChange(index, 'availablePasses', e.target.value)}
                        placeholder="0"
                      />
                    </Col>
                    <Col lg={2} md={3} sm={6}>
                      <label className="form-label">Max / person</label>
                      <input
                        type="number"
                        className="form-control"
                        value={pass.maxPassesPerPerson}
                        onChange={(e) => handleEventPassChange(index, 'maxPassesPerPerson', e.target.value)}
                        placeholder="5"
                      />
                    </Col>
                    <Col lg={1}>
                      <button type="button" className="ev-btn-remove" onClick={() => removeEventPass(index)} aria-label="Remove pass">
                        ✕
                      </button>
                    </Col>
                    <Col lg={6}>
                      <label className="form-label d-block">Perks</label>
                      <div className="d-flex gap-4 flex-wrap">
                        <div className="form-check form-switch">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={`pass-food-${index}`}
                            checked={!!pass.foodIncluded}
                            onChange={(e) => handleEventPassChange(index, 'foodIncluded', e.target.checked)}
                          />
                          <label className="form-check-label" htmlFor={`pass-food-${index}`}>
                            🍽️ Food included
                          </label>
                        </div>
                        <div className="form-check form-switch">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={`pass-parking-${index}`}
                            checked={!!pass.parkingAvailable}
                            onChange={(e) => handleEventPassChange(index, 'parkingAvailable', e.target.checked)}
                          />
                          <label className="form-check-label" htmlFor={`pass-parking-${index}`}>
                            🅿️ Parking available
                          </label>
                        </div>
                      </div>
                    </Col>
                    <Col lg={6}>
                      <label className="form-label">Description (optional)</label>
                      <input
                        type="text"
                        className="form-control"
                        value={pass.description}
                        onChange={(e) => handleEventPassChange(index, 'description', e.target.value)}
                        placeholder="e.g. Access to all 3 days, lounge entry, free parking"
                      />
                    </Col>
                  </Row>
                </div>
              ))}
            </section>

            {/* Participation Type */}
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">Participation type</h5>
                  <p className="ev-card-sub">Managed by admin in Events → Participation Types</p>
                </div>
              </div>
              <Row>
                <Col lg={6}>
                  <select
                    className="form-select"
                    value={selectedParticipationType}
                    onChange={(e) => setSelectedParticipationType(e.target.value)}
                    disabled={participationTypesLoading}>
                    <option value="">{participationTypesLoading ? 'Loading...' : '-- Select Participation Type --'}</option>
                    {participationTypes.map((pt) => (
                      <option key={pt._id} value={pt.name}>
                        {pt.name}
                      </option>
                    ))}
                  </select>
                  {participationTypes.length === 0 && !participationTypesLoading && (
                    <small className="ev-hint">No participation types found. Ask admin to add them in Events → Participation Types.</small>
                  )}
                </Col>
              </Row>
            </section>
          </div>

          {/* ================= PEOPLE ================= */}
          <div className={panel('people')}>
            {/* Performers */}
            <section className="ev-card">
              <div className="ev-card-head">
                <h5 className="ev-card-title">Performers</h5>
                <button type="button" className="ev-btn-add" onClick={addPerformer}>
                  + Add performer
                </button>
              </div>
              {performers.map((performer, index) => (
                <div className="ev-row-card" key={`performer-${index}`}>
                  <Row className="g-3 align-items-end">
                    <Col lg={3} md={6}>
                      <label className="form-label">Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={performer.name}
                        onChange={(e) => handleChange(index, 'name', e.target.value)}
                        placeholder="Enter performer's name"
                      />
                    </Col>
                    <Col lg={2} md={6}>
                      <label className="form-label">Type</label>
                      <select className="form-select" value={performer.type} onChange={(e) => handleChange(index, 'type', e.target.value)}>
                        <option value="">Select</option>
                        <option value="artist">Artist</option>
                        <option value="comedian">Comedian</option>
                        <option value="band">Band</option>
                        <option value="speaker">Speaker</option>
                        <option value="other">Other</option>
                      </select>
                    </Col>
                    <Col lg={3} md={6}>
                      <label className="form-label">Bio</label>
                      <input
                        type="text"
                        className="form-control"
                        value={performer.bio}
                        onChange={(e) => handleChange(index, 'bio', e.target.value)}
                        placeholder="Short bio"
                      />
                    </Col>
                    <Col lg={3} md={5}>
                      <label className="form-label">Image</label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control"
                        onChange={(e) => handleChange(index, 'image', e.target.files?.[0] || null)}
                      />
                    </Col>
                    <Col lg={1} md={1}>
                      {performers.length > 1 && (
                        <button
                          type="button"
                          className="ev-btn-remove"
                          aria-label="Remove performer"
                          onClick={() => setPerformers((prev) => prev.filter((_, i) => i !== index))}>
                          ✕
                        </button>
                      )}
                    </Col>
                  </Row>
                </div>
              ))}
            </section>

            {/* Organizers */}
            <section className="ev-card">
              <div className="ev-card-head">
                <h5 className="ev-card-title">Organizers</h5>
                <button type="button" className="ev-btn-add" onClick={addOrganizers}>
                  + Add organizer
                </button>
              </div>
              {organizers.map((organizer, index) => (
                <div className="ev-row-card" key={`organizer-${index}`}>
                  <Row className="g-3 align-items-end">
                    <Col lg={3} md={6}>
                      <label className="form-label">Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={organizer.name}
                        onChange={(e) => handleChangeOrganizers(index, 'name', e.target.value)}
                        placeholder="Enter organizer's name"
                      />
                    </Col>
                    <Col lg={3} md={6}>
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        className="form-control"
                        value={organizer.email}
                        onChange={(e) => handleChangeOrganizers(index, 'email', e.target.value)}
                        placeholder="Enter email"
                      />
                    </Col>
                    <Col lg={2} md={6}>
                      <label className="form-label">Phone</label>
                      <input
                        type="text"
                        className="form-control"
                        value={organizer.phone}
                        onChange={(e) => handleChangeOrganizers(index, 'phone', e.target.value)}
                        placeholder="Phone number"
                      />
                    </Col>
                    <Col lg={3} md={5}>
                      <label className="form-label">Logo</label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control"
                        onChange={(e) => handleChangeOrganizers(index, 'logo', e.target.files?.[0] || null)}
                      />
                    </Col>
                    <Col lg={1} md={1}>
                      {organizers.length > 1 && (
                        <button
                          type="button"
                          className="ev-btn-remove"
                          aria-label="Remove organizer"
                          onClick={() => setOrganizers((prev) => prev.filter((_, i) => i !== index))}>
                          ✕
                        </button>
                      )}
                    </Col>
                  </Row>
                </div>
              ))}
            </section>
          </div>

          {/* ================= HOME PAGE ================= */}
          <div className={panel('home')}>
            <section className="ev-card">
              <div className="ev-card-head">
                <div>
                  <h5 className="ev-card-title">Home page placement</h5>
                  <p className="ev-card-sub">Choose where and how this event appears on the home page</p>
                </div>
              </div>
              <Row className="g-3">
                <Col md={6}>
                  <label className="form-label">Home page section</label>
                  <select {...register('homeSection')} className="form-select" disabled={sectionsLoading}>
                    <option value="">{sectionsLoading ? 'Loading...' : '-- Not featured on home --'}</option>
                    {sectionDividers.map((s: any) => (
                      <option key={s._id} value={s._id}>
                        {labelOf(s)}
                      </option>
                    ))}
                  </select>
                  <small className="ev-hint">Pick a section to feature this event</small>
                </Col>

                <Col md={6}>
                  <label className="form-label">Home page section title</label>
                  <select {...register('homeSectionTitle')} className="form-select" disabled={sectionTitlesLoading}>
                    <option value="">{sectionTitlesLoading ? 'Loading...' : '-- No title --'}</option>
                    {sectionTitles.map((s: any) => (
                      <option key={s._id} value={s._id}>
                        {labelOf(s)}
                      </option>
                    ))}
                  </select>
                </Col>

                <Col md={6}>
                  <label className="form-label">Section type</label>
                  <select {...register('sectionType')} className={`form-select ${inv('sectionType')}`}>
                    <option value="vertical">Vertical</option>
                    <option value="horizontal">Horizontal</option>
                  </select>
                  <small className="ev-hint">How the card looks inside the section</small>
                </Col>

                <Col md={6}>
                  <label className="form-label">Order</label>
                  <input type="number" min={0} {...register('order')} className={`form-control ${inv('order')}`} placeholder="0" />
                  <small className="ev-hint">Lower number comes first</small>
                  {errors.order && <small className="ev-error">{errors.order.message}</small>}
                </Col>

                <Col md={12}>
                  <div className={`ev-toggle ${watch('homeBanner') ? 'on' : ''}`}>
                    <div>
                      <p className="ev-toggle-title">Home banner</p>
                      <p className="ev-toggle-sub">Show this event in the banner at the top of the home page.</p>
                    </div>
                    <div className="form-check form-switch m-0 p-0">
                      <input type="checkbox" className="form-check-input" id="homeBanner" {...register('homeBanner')} />
                    </div>
                  </div>
                </Col>
              </Row>
            </section>
          </div>

          {/* ===== Sticky footer ===== */}
          <div className="ev-footer">
            {isUploading && (
              <div className="mb-2">
                <div className="d-flex align-items-center gap-2 mb-1">
                  <Spinner animation="border" size="sm" variant="primary" />
                  <span className="text-muted small">{uploadStatus || 'Processing...'}</span>
                </div>
                <ProgressBar
                  now={uploadProgress}
                  variant={uploadProgress === 100 ? 'success' : 'primary'}
                  animated={uploadProgress < 100}
                  style={{ height: 6 }}
                />
              </div>
            )}
            <div className="d-flex flex-wrap justify-content-between gap-2">
              <Button type="button" className="ev-btn-ghost" onClick={() => router.push('/events/events-list')} disabled={isUploading}>
                Cancel
              </Button>
              <div className="d-flex gap-2">
                <Button
                  type="button"
                  className="ev-btn-ghost"
                  onClick={() => setActiveTab(TABS[tabIndex - 1].key)}
                  disabled={tabIndex === 0 || isUploading}>
                  Back
                </Button>
                {tabIndex < TABS.length - 1 && (
                  <Button type="button" className="ev-btn-ghost" onClick={() => setActiveTab(TABS[tabIndex + 1].key)} disabled={isUploading}>
                    Next
                  </Button>
                )}
                <Button type="submit" className="ev-btn-primary" disabled={isUploading}>
                  {isUploading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      Saving...
                    </>
                  ) : (
                    'Create event'
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Toast Notification */}
      <ToastContainer position="top-end" className="p-3" style={{ zIndex: 2000 }}>
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3500} autohide bg={toastVariant === 'success' ? 'success' : 'danger'}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default EventsAdd
