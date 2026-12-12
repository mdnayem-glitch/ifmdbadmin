/* eslint-disable @next/next/no-img-element */
'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row, Spinner, Toast, ToastContainer, Tab, Nav } from 'react-bootstrap'
import { Controller, useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { useGetMoviesByIdQuery, useUpdateMovieJsonMutation, useGetMovieFormOptionsQuery } from '@/store/moviesApi'
import type { SelectOption } from '@/store/moviesApi'
import { useUploadSingleMutation } from '@/store/uploadApi'
import CloudflareVideoUploader from '@/components/CloudflareVideoUploader'

type Props = { id: string }

type FormValues = {
  title: string
  originalTitle?: string
  MovieNameImg?: string
  shortDesc?: string
  posterUrl: string
  backdropUrl?: string
  trailerUrl?: string
  // Dropdown references (ObjectId, "" = none)
  category?: string | null
  homeSection?: string | null
  homeSectionTitle?: string | null
  PopularGenres?: string[]
  PopularLanguages?: string[]
  // Home page placement
  sectionType?: 'vertical' | 'horizontal'
  order?: number | ''
  homeBanner?: boolean
  releaseDate: string
  status?: 'upcoming' | 'released' | 'in_production' | ''
  director?: string
  producer?: string
  productionCost?: number | ''
  rating: 'G' | 'PG' | 'PG-13' | 'R' | 'NC-17' | 'NR' | ''
  imdbRating: number
  rottenTomatoesRating?: number | ''
  formats?: string[]
  originalLanguage?: string
  duration: number
  uaCertification?: string
  description?: string
  galleryImages?: string[]
  budget?: number | ''
  boxOffice?: number | ''
  productionCompanies?: string[]
  distributors?: string[]
  tags?: string[]
  awards?: string[]
  isActive?: boolean
  productionhouse?: string
  website?: string
  address?: string
  state?: string
  country?: string
  phone?: string
  email?: string
  tradeStatus?: 'get_it_now' | 'sold_out' | 'out_of_stock' | 'coming_soon' | 'limited_offer' | 'negotiating'
  isScheduled?: boolean
  visibleFrom?: string | null
  visibleUntil?: string | null
  autoDeleteOnExpiry?: boolean
}

type CastItem = { name: string; type?: string; image?: string }
type CrewItem = { name: string; designation?: string; image?: string }
type PricingItem = {
  countryCode: string
  countryName: string
  currency: string
  askingPrice: number
  negotiable: boolean
  notes: string
}

const emptyCast: CastItem = { name: '', type: '', image: '' }
const emptyCrew: CrewItem = { name: '', designation: '', image: '' }
const emptyPricing: PricingItem = { countryCode: '', countryName: '', currency: '', askingPrice: 0, negotiable: true, notes: '' }

// Fallbacks used only until /movies/form-options has loaded
const FALLBACK_RATING: SelectOption[] = ['G', 'PG', 'PG-13', 'R', 'NC-17', 'NR'].map((v) => ({ value: v, label: v }))
const FALLBACK_STATUS: SelectOption[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'released', label: 'Released' },
  { value: 'in_production', label: 'In Production' },
]
const FALLBACK_SECTION_TYPE: SelectOption[] = [
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
]
const FALLBACK_TRADE_STATUS: SelectOption[] = [
  { value: 'get_it_now', label: 'Get It Now' },
  { value: 'sold_out', label: 'Sold Out' },
  { value: 'out_of_stock', label: 'Out of Stock' },
  { value: 'coming_soon', label: 'Coming Soon' },
  { value: 'limited_offer', label: 'Limited Offer' },
  { value: 'negotiating', label: 'Negotiating' },
]

// "get_it_now" -> "Get It Now" (labels for enum values coming from the API)
const prettify = (v: string) => v.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const FORMAT_OPTIONS = [
  { value: '2d', label: '2D' },
  { value: '3d', label: '3D' },
  { value: 'imax', label: 'IMAX' },
  { value: 'imax_3d', label: 'IMAX 3D' },
  { value: 'imax_4d', label: 'IMAX 4D' },
  { value: 'imax_5d', label: 'IMAX 5D' },
  { value: '4dx', label: '4DX' },
  { value: 'dolby_atmos', label: 'Dolby Atmos' },
  { value: 'dolby_cinema', label: 'Dolby Cinema' },
  { value: 'screenx', label: 'ScreenX' },
  { value: 'd_box', label: 'D-BOX' },
  { value: 'hdr', label: 'HDR' },
  { value: 'uhd', label: 'UHD' },
  { value: 'virtual_reality', label: 'Virtual Reality (VR)' },
  { value: 'hfr', label: 'High Frame Rate (HFR)' },
  { value: 'laser', label: 'Laser Projection' },
]

// ISO country code : currency. Names come from the browser's Intl data.
const CURRENCY_MAP =
  'AD:EUR AE:AED AF:AFN AG:XCD AL:ALL AM:AMD AO:AOA AR:ARS AT:EUR AU:AUD AZ:AZN BA:BAM BB:BBD BD:BDT BE:EUR BF:XOF BG:EUR BH:BHD BI:BIF BJ:XOF BN:BND BO:BOB BR:BRL BS:BSD BT:BTN BW:BWP BY:BYN BZ:BZD CA:CAD CD:CDF CF:XAF CG:XAF CH:CHF CI:XOF CL:CLP CM:XAF CN:CNY CO:COP CR:CRC CU:CUP CV:CVE CY:EUR CZ:CZK DE:EUR DJ:DJF DK:DKK DM:XCD DO:DOP DZ:DZD EC:USD EE:EUR EG:EGP ER:ERN ES:EUR ET:ETB FI:EUR FJ:FJD FM:USD FR:EUR GA:XAF GB:GBP GD:XCD GE:GEL GH:GHS GM:GMD GN:GNF GQ:XAF GR:EUR GT:GTQ GW:XOF GY:GYD HK:HKD HN:HNL HR:EUR HT:HTG HU:HUF ID:IDR IE:EUR IL:ILS IN:INR IQ:IQD IR:IRR IS:ISK IT:EUR JM:JMD JO:JOD JP:JPY KE:KES KG:KGS KH:KHR KI:AUD KM:KMF KN:XCD KP:KPW KR:KRW KW:KWD KZ:KZT LA:LAK LB:LBP LC:XCD LI:CHF LK:LKR LR:LRD LS:LSL LT:EUR LU:EUR LV:EUR LY:LYD MA:MAD MC:EUR MD:MDL ME:EUR MG:MGA MH:USD MK:MKD ML:XOF MM:MMK MN:MNT MO:MOP MR:MRU MT:EUR MU:MUR MV:MVR MW:MWK MX:MXN MY:MYR MZ:MZN NA:NAD NE:XOF NG:NGN NI:NIO NL:EUR NO:NOK NP:NPR NR:AUD NZ:NZD OM:OMR PA:PAB PE:PEN PG:PGK PH:PHP PK:PKR PL:PLN PS:ILS PT:EUR PW:USD PY:PYG QA:QAR RO:RON RS:RSD RU:RUB RW:RWF SA:SAR SB:SBD SC:SCR SD:SDG SE:SEK SG:SGD SI:EUR SK:EUR SL:SLE SM:EUR SN:XOF SO:SOS SR:SRD SS:SSP ST:STN SV:USD SY:SYP SZ:SZL TD:XAF TG:XOF TH:THB TJ:TJS TL:USD TM:TMT TN:TND TO:TOP TR:TRY TT:TTD TV:AUD TW:TWD TZ:TZS UA:UAH UG:UGX US:USD UY:UYU UZ:UZS VA:EUR VC:XCD VE:VES VN:VND VU:VUV WS:WST XK:EUR YE:YER ZA:ZAR ZM:ZMW ZW:ZWG'

const regionNames = new (Intl as any).DisplayNames(['en'], { type: 'region' })
// Short names already saved on existing movies
const SHORT_NAMES: Record<string, string> = { US: 'USA', GB: 'UK', AE: 'UAE' }

const COUNTRY_OPTIONS = CURRENCY_MAP.split(' ')
  .map((pair) => {
    const [code, currency] = pair.split(':')
    return { code, currency, name: SHORT_NAMES[code] ?? String(regionNames.of(code)) }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

const MOVIE_COUNTRIES = COUNTRY_OPTIONS.map((c) => c.name)

const TABS = [
  { key: 'basic', label: 'Basic Info' },
  { key: 'media', label: 'Media' },
  { key: 'people', label: 'Cast & Crew' },
  { key: 'company', label: 'Company' },
  { key: 'pricing', label: 'Pricing & Visibility' },
]

// Which tab holds each validated field, so Save can jump to the first error
const TAB_FIELDS: Record<string, string[]> = {
  basic: [
    'title',
    'description',
    'releaseDate',
    'duration',
    'PopularGenres',
    'PopularLanguages',
    'category',
    'sectionType',
    'order',
    'status',
    'rating',
    'imdbRating',
    'rottenTomatoesRating',
    'productionCost',
    'budget',
    'boxOffice',
  ],
  media: ['posterUrl', 'backdropUrl', 'MovieNameImg', 'galleryImages', 'trailerUrl'],
  company: ['country', 'productionhouse', 'address', 'email', 'website'],
  pricing: ['tradeStatus', 'visibleFrom', 'visibleUntil'],
}
const tabOfErrors = (errors: object) => TABS.find((t) => TAB_FIELDS[t.key]?.some((f) => f in errors))?.key ?? 'basic'

// Titles of the selected ids (saved as the movie's genres / languages)
const labelsFor = (options: SelectOption[] | undefined, ids: string[] = []) => ids.map((id) => options?.find((o) => o.value === id)?.label ?? '')

// ISO date -> local "YYYY-MM-DDTHH:mm" for the date picker
const toLocalInput = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Reference fields come back as an id or a populated object
const refId = (ref: any): string => (ref && typeof ref === 'object' ? ref._id || '' : ref || '')

// Optional number: "" / null -> undefined, otherwise must be >= 0
const optionalNumber = () =>
  yup
    .number()
    .transform((value, original) => (original === '' || original === null ? undefined : value))
    .typeError('Must be a number')
    .min(0)
    .optional()

// Optional dropdown holding an ObjectId ("" = nothing selected)
const optionalRefField = () => yup.string().nullable().optional()

const schema = yup.object({
  title: yup.string().required('Please enter title'),
  originalTitle: yup.string().optional(),
  MovieNameImg: yup.string().optional(),
  shortDesc: yup.string().optional(),
  // plain strings: yup's url() rejects '' (the empty default)
  posterUrl: yup.string().url('Please enter a valid URL').required('Please upload the horizontal image'),
  trailerUrl: yup.string().optional(),
  backdropUrl: yup.string().optional(),

  // Dropdown references (ObjectId)
  category: optionalRefField(),
  homeSection: optionalRefField(),
  homeSectionTitle: optionalRefField(),
  PopularGenres: yup.array(yup.string()).min(1, 'Please select at least one genre').required('Please select at least one genre'),
  PopularLanguages: yup.array(yup.string()).min(1, 'Please select at least one language').required('Please select at least one language'),

  // Home page placement
  sectionType: yup.string().oneOf(['vertical', 'horizontal'], 'Invalid section type').default('vertical'),
  order: yup
    .number()
    .transform((value, original) => (original === '' || original === null ? 0 : value))
    .typeError('Order must be a number')
    .min(0, 'Order cannot be negative')
    .default(0),
  homeBanner: yup.boolean().default(false),

  releaseDate: yup.string().required('Please select release date'),
  status: yup.string().oneOf(['upcoming', 'released', 'in_production', '']).optional(),
  director: yup.string().optional(),
  producer: yup.string().optional(),
  productionCost: optionalNumber(),
  rating: yup.string().oneOf(['G', 'PG', 'PG-13', 'R', 'NC-17', 'NR']).required('Please select rating'),
  imdbRating: yup.number().typeError('Must be a number').min(0).max(10).required('Please enter Moviemart rating'),
  rottenTomatoesRating: optionalNumber().max(100, 'Must be 100 or less'),
  formats: yup.array(yup.string()).optional(),
  originalLanguage: yup.string().optional(),
  duration: yup.number().typeError('Must be a number').min(1, 'Duration must be at least 1 minute').required('Please enter duration'),
  uaCertification: yup.string().optional(),
  description: yup.string().required('Please enter description'),
  country: yup.string().required('Please select country'),
  galleryImages: yup.array(yup.string()).optional(),
  budget: optionalNumber(),
  boxOffice: optionalNumber(),
  productionCompanies: yup.array(yup.string()).optional(),
  distributors: yup.array(yup.string()).optional(),
  tags: yup.array(yup.string()).optional(),
  awards: yup.array(yup.string()).optional(),
  isActive: yup.boolean().optional(),
  tradeStatus: yup.string().oneOf(['get_it_now', 'sold_out', 'out_of_stock', 'coming_soon', 'limited_offer', 'negotiating']).optional(),
  isScheduled: yup.boolean().default(false),
  visibleFrom: yup.string().when('isScheduled', {
    is: true,
    then: (s) => s.required('Visible from date is required'),
    otherwise: (s) => s.optional().nullable(),
  }),
  visibleUntil: yup.string().when('isScheduled', {
    is: true,
    then: (s) => s.required('Visible until date is required'),
    otherwise: (s) => s.optional().nullable(),
  }),
  autoDeleteOnExpiry: yup.boolean().default(false),
})

// Removes blanks and repeats, ignoring case and extra spaces ("Hindi" = " hindi ")
const unique = (list: any[] = []): string[] => {
  const seen = new Map<string, string>()
  list.forEach((item) => {
    const v = String(item ?? '').trim()
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v)
  })
  return Array.from(seen.values())
}

// "Type and press Enter" list input (companies, distributors, languages, tags, awards)
const TagInput = ({ value, onChange, placeholder }: { value?: string[]; onChange: (v: string[]) => void; placeholder?: string }) => {
  const [text, setText] = useState('')
  const list = unique(value)

  const add = () => {
    const v = text.trim()
    if (v) onChange(unique([...list, v]))
    setText('')
  }

  return (
    <>
      <div className="d-flex gap-2 flex-wrap mb-2">
        {list.map((val, idx) => (
          <span key={idx} className="badge bg-secondary">
            {val}
            <button
              type="button"
              className="btn-close btn-close-white btn-sm ms-2"
              aria-label="Remove"
              onClick={() => onChange(list.filter((_, i) => i !== idx))}
            />
          </span>
        ))}
      </div>
      <div className="input-group">
        <input
          type="text"
          className="form-control"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          placeholder={placeholder || 'Type and press Enter'}
        />
        <button type="button" className="btn btn-outline-primary" onClick={add}>
          Add
        </button>
      </div>
    </>
  )
}

// ===================== Dropdown =====================

type CommonProps = {
  options?: SelectOption[]
  placeholder?: string
  loading?: boolean
}

type SelectProps = CommonProps &
  ({ multiple: true; value?: string[]; onChange: (v: string[]) => void } | { multiple?: false; value?: string | null; onChange: (v: string) => void })

// Searchable dropdown: single select, or multiselect with chips
function Select(props: SelectProps) {
  const { options = [], placeholder = 'Select...', loading } = props
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  const selected: string[] = props.multiple ? (props.value ?? []) : props.value ? [props.value] : []
  const filtered = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    if (!open) return setQuery('')
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const pick = (v: string) => {
    if (props.multiple) {
      props.onChange(selected.includes(v) ? selected.filter((s) => s !== v) : [...selected, v])
    } else {
      props.onChange(v)
      setOpen(false)
    }
  }

  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v

  return (
    <div ref={ref} className="position-relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <div
        // eslint-disable-next-line jsx-a11y/role-has-required-aria-props
        role="combobox"
        aria-expanded={open}
        tabIndex={0}
        className="form-control d-flex align-items-center justify-content-between rounded-3"
        style={{ cursor: 'pointer', minHeight: 44, height: 'auto', padding: '6px 14px', gap: 12 }}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            setOpen((o) => !o)
          }
        }}>
        <div className="d-flex flex-wrap align-items-center" style={{ gap: 8, minWidth: 0 }}>
          {selected.length === 0 && <span className="text-muted">{loading ? 'Loading...' : placeholder}</span>}
          {props.multiple
            ? selected.map((v) => (
                <span key={v} className="badge rounded-pill bg-primary d-inline-flex align-items-center" style={{ gap: 8, padding: '7px 12px' }}>
                  {labelOf(v)}
                  <button
                    type="button"
                    className="btn-close btn-close-white"
                    style={{ fontSize: 8 }}
                    aria-label={`Remove ${labelOf(v)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      pick(v)
                    }}
                  />
                </span>
              ))
            : selected.map((v) => <span key={v}>{labelOf(v)}</span>)}
        </div>
        <span className="text-muted shrink-0">{loading ? <Spinner size="sm" animation="border" /> : open ? '▴' : '▾'}</span>
      </div>

      {open && (
        <div
          className="position-absolute inset-s-0 w-100 bg-body border rounded-3 shadow"
          style={{ zIndex: 1050, top: 'calc(100% + 6px)', padding: 10 }}>
          <input
            autoFocus
            className="form-control rounded-3"
            style={{ marginBottom: 8, padding: '8px 12px' }}
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // stop Enter from submitting the movie form
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
          <div className="d-flex flex-column" style={{ maxHeight: 240, overflowY: 'auto', gap: 4 }}>
            {!props.multiple && selected.length > 0 && (
              <button type="button" className="dropdown-item rounded-2 text-muted shrink-0" style={{ padding: '10px 12px' }} onClick={() => pick('')}>
                Clear selection
              </button>
            )}
            {filtered.map((o) => (
              <button
                type="button"
                key={o.value}
                className={`dropdown-item rounded-2 d-flex justify-content-between align-items-center text-wrap shrink-0 ${
                  selected.includes(o.value) ? 'bg-primary-subtle text-body fw-semibold' : ''
                }`}
                style={{ padding: '10px 12px', gap: 12 }}
                onClick={() => pick(o.value)}>
                <span>{o.label}</span>
                {selected.includes(o.value) && <span className="text-primary">✓</span>}
              </button>
            ))}
            {filtered.length === 0 && <div className="text-muted small px-2 py-2">No options found</div>}
          </div>
        </div>
      )}
    </div>
  )
}

// ===================== Date picker =====================

type DatePickerProps = {
  value?: string | null // "YYYY-MM-DD", or "YYYY-MM-DDTHH:mm" when withTime
  onChange: (v: string) => void
  withTime?: boolean
  placeholder?: string
  invalid?: boolean
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad = (n: number) => String(n).padStart(2, '0')
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
// Parse as local time, so the day never shifts with the timezone
const parse = (v?: string | null) => (v ? new Date(v.length === 10 ? `${v}T00:00` : v) : null)

function DatePicker({ value, onChange, withTime, placeholder = 'Select date', invalid }: DatePickerProps) {
  const date = parse(value)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => date ?? new Date())
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const year = view.getFullYear()
  const month = view.getMonth()
  const blanks = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear + 10 - 1900 + 1 }, (_, i) => thisYear + 10 - i)
  const selectedKey = value?.slice(0, 10)
  const time = value?.slice(11, 16) || '00:00'
  const now = new Date()
  const todayKey = toKey(now.getFullYear(), now.getMonth(), now.getDate())

  const pick = (key: string) => {
    onChange(withTime ? `${key}T${time}` : key)
    if (!withTime) setOpen(false)
  }

  const label = date
    ? date.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : placeholder

  return (
    <div ref={ref} className="position-relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        className={`form-control text-start d-flex justify-content-between rounded-3 ${invalid ? 'is-invalid' : ''}`}
        onClick={() => {
          setView(date ?? new Date())
          setOpen((o) => !o)
        }}>
        <span className={date ? '' : 'text-muted'}>{label}</span>
        <span>📅</span>
      </button>

      {open && (
        <div className="position-absolute bg-body border rounded-4 shadow p-3 mt-1" style={{ zIndex: 1050, width: 300 }}>
          <div className="d-flex align-items-center gap-1 mb-2">
            <button type="button" className="btn btn-sm btn-light" aria-label="Previous month" onClick={() => setView(new Date(year, month - 1, 1))}>
              ‹
            </button>
            <select className="form-select form-select-sm" value={month} onChange={(e) => setView(new Date(year, Number(e.target.value), 1))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
            <select className="form-select form-select-sm" value={year} onChange={(e) => setView(new Date(Number(e.target.value), month, 1))}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-sm btn-light" aria-label="Next month" onClick={() => setView(new Date(year, month + 1, 1))}>
              ›
            </button>
          </div>

          <div className="text-center" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <small key={d} className="text-muted">
                {d}
              </small>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const key = toKey(year, month, i + 1)
              const style = key === selectedKey ? 'btn-primary' : key === todayKey ? 'btn-outline-primary' : 'btn-light'
              return (
                <button type="button" key={key} className={`btn btn-sm rounded-circle p-0 ${style}`} style={{ height: 34 }} onClick={() => pick(key)}>
                  {i + 1}
                </button>
              )
            })}
          </div>

          {withTime && (
            <input
              type="time"
              className="form-control form-control-sm mt-2"
              value={time}
              disabled={!selectedKey}
              onChange={(e) => onChange(`${selectedKey}T${e.target.value || '00:00'}`)}
            />
          )}

          <div className="d-flex justify-content-between mt-2">
            <button
              type="button"
              className="btn btn-sm btn-link"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}>
              Clear
            </button>
            <button type="button" className="btn btn-sm btn-link" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ===================== Image upload =====================

type ImageUploadProps = { height?: number } & (
  | { multiple: true; value?: string[]; onChange: (v: string[]) => void }
  | { multiple?: false; value?: string | null; onChange: (v: string) => void }
)

// Each instance has its own upload state, preview and remove button
function ImageUpload(props: ImageUploadProps) {
  const { height = 140 } = props
  const [uploadSingle] = useUploadSingleMutation()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  const urls: string[] = props.multiple ? (props.value ?? []) : props.value ? [props.value] : []

  // Latest list, so removing an image during an upload is not undone
  const latest = useRef(urls)
  useEffect(() => {
    latest.current = urls
  })

  const upload = async (files: File[]) => {
    if (files.length === 0) return
    setUploading(true)
    setError('')
    const done: string[] = []
    const failed: string[] = []
    for (const file of files) {
      try {
        done.push(await uploadSingle(file).unwrap())
      } catch (err) {
        console.error('Upload failed:', file.name, err)
        failed.push(file.name)
      }
    }
    if (done.length > 0) {
      if (props.multiple) props.onChange([...latest.current, ...done])
      else props.onChange(done[0])
    }
    if (failed.length > 0) setError(`Upload failed: ${failed.join(', ')}`)
    setUploading(false)
  }

  const remove = (url: string) => {
    if (props.multiple) props.onChange(urls.filter((u) => u !== url))
    else props.onChange('')
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-2">
        {urls.map((url, i) => (
          // eslint-disable-next-line react/jsx-no-comment-textnodes
          <div key={`${url}-${i}`} className="position-relative border rounded-3 bg-light p-1">
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Uploaded preview" className="rounded-2" style={{ height, maxWidth: '100%', objectFit: 'contain' }} />
            <button
              type="button"
              className="btn btn-danger btn-sm position-absolute top-0 inset-e-0 rounded-circle py-0 px-2"
              aria-label="Remove image"
              onClick={() => remove(url)}>
              ×
            </button>
          </div>
        ))}
      </div>

      <label
        className="d-flex justify-content-center align-items-center gap-2 border rounded-3 p-3 text-muted w-100"
        style={{ borderStyle: 'dashed', cursor: uploading ? 'wait' : 'pointer' }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (uploading) return
          const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
          upload(props.multiple ? files : files.slice(0, 1))
        }}>
        {uploading ? (
          <>
            <Spinner size="sm" animation="border" /> Uploading...
          </>
        ) : (
          <span>{props.multiple ? 'Click or drop images' : urls.length ? 'Replace image' : 'Click or drop an image'}</span>
        )}
        <input
          type="file"
          accept="image/*"
          multiple={props.multiple}
          disabled={uploading}
          className="visually-hidden"
          onChange={(e) => {
            const files = Array.from(e.currentTarget.files ?? [])
            e.currentTarget.value = ''
            upload(files)
          }}
        />
      </label>
      {error && <small className="text-danger">{error}</small>}
    </div>
  )
}

// Keeps the saved value labelled even if it is not in the options (e.g. now inactive)
const withCurrent = (options: SelectOption[] | undefined, current: any): SelectOption[] => {
  const list = [...(options ?? [])]
  ;[current].flat().forEach((c: any) => {
    if (c?._id && !list.some((o) => o.value === c._id)) list.push({ value: c._id, label: c.title || c.name || c._id })
  })
  return list
}

// Multiselect values: ids from an array (or an old single value)
const refIds = (refs: any): string[] => [refs].flat().map(refId).filter(Boolean)

const MoviesEditForm: React.FC<Props> = ({ id }) => {
  const { data: movie, isLoading, isError } = useGetMoviesByIdQuery(id)
  const [updateMovie, { isLoading: isSaving }] = useUpdateMovieJsonMutation()

  // All dropdown options (DB refs + model enums) in one call
  const { data: opts, isLoading: isOptionsLoading } = useGetMovieFormOptionsQuery()

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)
  const [tab, setTab] = useState('basic')

  // Trailer video state
  const [trailerUrl, setTrailerUrl] = useState('')
  const [cloudflareTrailerUid, setCloudflareTrailerUid] = useState('')

  // Simple cast/crew admin arrays
  const [cast, setCast] = useState<CastItem[]>([{ ...emptyCast }])
  const [crew, setCrew] = useState<CrewItem[]>([{ ...emptyCrew }])

  // Country pricing state
  const [countryPricing, setCountryPricing] = useState<PricingItem[]>([{ ...emptyPricing }])

  const addCountryPricing = () => setCountryPricing((prev) => [...prev, { ...emptyPricing }])
  const removeCountryPricing = (index: number) => setCountryPricing((prev) => prev.filter((_, i) => i !== index))
  const handleCountryPricingChange = (index: number, patch: Partial<PricingItem>) =>
    setCountryPricing((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], ...patch }
      return updated
    })

  const addCast = () => setCast((prev) => [...prev, { ...emptyCast }])
  const removeCast = (index: number) => setCast((prev) => prev.filter((_, i) => i !== index))
  const handleCastChange = (index: number, field: keyof CastItem, value: any) =>
    setCast((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })

  const addCrew = () => setCrew((prev) => [...prev, { ...emptyCrew }])
  const removeCrew = (index: number) => setCrew((prev) => prev.filter((_, i) => i !== index))
  const handleCrewChange = (index: number, field: keyof CrewItem, value: any) =>
    setCrew((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as any,
    defaultValues: {
      title: '',
      originalTitle: '',
      MovieNameImg: '',
      shortDesc: '',
      posterUrl: '',
      backdropUrl: '',
      trailerUrl: '',
      category: '',
      homeSection: '',
      homeSectionTitle: '',
      PopularGenres: [],
      PopularLanguages: [],
      sectionType: 'vertical',
      order: 0,
      homeBanner: false,
      releaseDate: '',
      status: '',
      director: '',
      producer: '',
      productionCost: '',
      rating: '',
      imdbRating: 0,
      rottenTomatoesRating: '',
      formats: [],
      originalLanguage: '',
      duration: 0,
      uaCertification: '',
      description: '',
      galleryImages: [],
      budget: '',
      boxOffice: '',
      productionCompanies: [],
      distributors: [],
      tags: [],
      awards: [],
      isActive: true,
      productionhouse: '',
      website: '',
      address: '',
      state: '',
      country: '',
      phone: '',
      email: '',
      tradeStatus: 'get_it_now',
      isScheduled: false,
      visibleFrom: '',
      visibleUntil: '',
      autoDeleteOnExpiry: false,
    },
  })

  const countryWatch = watch('country')

  useEffect(() => {
    if (!movie) return

    reset({
      title: movie.title || '',
      originalTitle: movie.originalTitle || '',
      MovieNameImg: movie.MovieNameImg || '',
      shortDesc: movie.shortDesc || '',
      posterUrl: movie.posterUrl || '',
      backdropUrl: movie.backdropUrl || '',
      trailerUrl: movie.trailerUrl || '',
      // Dropdown references (id string even if the API populates them)
      category: refId(movie.category),
      homeSection: refId(movie.homeSection),
      homeSectionTitle: refId(movie.homeSectionTitle),
      PopularGenres: refIds(movie.PopularGenres),
      PopularLanguages: refIds(movie.PopularLanguages),
      // Home page placement (movies saved before these fields get the defaults)
      sectionType: movie.sectionType || 'vertical',
      order: movie.order ?? 0,
      homeBanner: movie.homeBanner ?? false,
      releaseDate: movie.releaseDate ? movie.releaseDate.substring(0, 10) : '',
      status: movie.status || '',
      director: movie.director || '',
      producer: movie.producer || '',
      productionCost: movie.productionCost ?? '',
      rating: movie.rating || '',
      imdbRating: Number(movie.imdbRating ?? 0),
      rottenTomatoesRating: movie.rottenTomatoesRating ?? '',
      formats: movie.formats || [],
      originalLanguage: movie.originalLanguage || '',
      duration: Number(movie.duration ?? 0),
      uaCertification: movie.uaCertification || '',
      description: movie.description || '',
      galleryImages: movie.galleryImages || [],
      budget: movie.budget ?? '',
      boxOffice: movie.boxOffice ?? '',
      productionCompanies: movie.productionCompanies || [],
      distributors: movie.distributors || [],
      tags: movie.tags || [],
      awards: movie.awards || [],
      isActive: movie.isActive ?? true,
      tradeStatus: movie.tradeStatus || 'get_it_now',
      productionhouse: movie.company?.productionHouse || '',
      website: movie.company?.website || '',
      address: movie.company?.address || '',
      state: movie.company?.state || '',
      country: movie.country || '',
      phone: movie.company?.phone || '',
      email: movie.company?.email || '',
      isScheduled: movie.isScheduled ?? false,
      visibleFrom: toLocalInput(movie.visibleFrom),
      visibleUntil: toLocalInput(movie.visibleUntil),
      autoDeleteOnExpiry: movie.autoDeleteOnExpiry ?? false,
    })

    // Prefill simple cast/crew (keep one empty row when there are none)
    const existingCast = (movie.cast || []).map((c) => ({ name: c.name || '', type: c.type || '', image: c.image || '' }))
    setCast(existingCast.length > 0 ? existingCast : [{ ...emptyCast }])
    const existingCrew = (movie.crew || []).map((c) => ({ name: c.name || '', designation: c.designation || '', image: c.image || '' }))
    setCrew(existingCrew.length > 0 ? existingCrew : [{ ...emptyCrew }])

    // Prefill trailer video
    if (movie.trailerUrl) setTrailerUrl(movie.trailerUrl)
    if (movie.cloudflareTrailerUid) setCloudflareTrailerUid(movie.cloudflareTrailerUid)

    // Prefill country pricing
    const existingPricing = movie.countryPricing || []
    setCountryPricing(
      existingPricing.length > 0
        ? existingPricing.map((p) => ({
            countryCode: p.countryCode || '',
            countryName: p.countryName || '',
            currency: p.currency || '',
            askingPrice: p.askingPrice || 0,
            negotiable: p.negotiable ?? true,
            notes: p.notes || '',
          }))
        : [{ ...emptyPricing }],
    )
  }, [movie, reset])

  const onSubmit = async (values: FormValues) => {
    try {
      const payload: any = {
        title: values.title,
        originalTitle: values.originalTitle,
        MovieNameImg: values.MovieNameImg,
        shortDesc: values.shortDesc,
        description: values.description,
        releaseDate: values.releaseDate,
        duration: Number(values.duration),

        // Dropdown references: ObjectId or null (backend also accepts "")
        category: values.category || null,
        homeSection: values.homeSection || null,
        homeSectionTitle: values.homeSectionTitle || null,
        PopularGenres: values.PopularGenres || [],
        PopularLanguages: values.PopularLanguages || [],

        // Home page placement
        sectionType: values.sectionType || 'vertical',
        order: Number(values.order) || 0,
        homeBanner: !!values.homeBanner,

        genres: unique(labelsFor(withCurrent(opts?.PopularGenres, movie?.PopularGenres), values.PopularGenres)).map((x) => x.toLowerCase()),
        languages: unique(labelsFor(withCurrent(opts?.PopularLanguages, movie?.PopularLanguages), values.PopularLanguages)),
        originalLanguage: values.originalLanguage,
        country: values.country,
        rating: values.rating,
        imdbRating: Number(values.imdbRating),
        rottenTomatoesRating: values.rottenTomatoesRating,
        status: values.status || undefined,
        posterUrl: values.posterUrl,
        backdropUrl: values.backdropUrl,
        galleryImages: values.galleryImages,
        budget: values.budget,
        boxOffice: values.boxOffice,
        productionCompanies: values.productionCompanies,
        distributors: values.distributors,
        tags: values.tags,
        awards: values.awards,
        isActive: values.isActive,
        director: values.director,
        producer: values.producer,
        productionCost: values.productionCost,
        uaCertification: values.uaCertification,
        // matches the model's company sub-document
        company: {
          productionHouse: values.productionhouse || '',
          website: values.website || '',
          address: values.address || '',
          state: values.state || '',
          phone: values.phone || '',
          email: values.email || '',
        },
        formats: values.formats || [],
        // rows without a name are dropped (the backend requires a name)
        cast: cast.filter((c) => c.name?.trim()).map((c) => ({ name: c.name, type: c.type || '', image: c.image || '' })),
        crew: crew.filter((c) => c.name?.trim()).map((c) => ({ name: c.name, designation: c.designation || '', image: c.image || '' })),
        tradeStatus: values.tradeStatus || 'get_it_now',
        countryPricing: countryPricing
          .filter((p) => p.countryCode)
          .map((p) => ({
            countryCode: p.countryCode,
            countryName: p.countryName,
            currency: p.currency,
            askingPrice: Number(p.askingPrice) || 0,
            negotiable: p.negotiable ?? true,
            notes: p.notes || '',
          })),
        // Visibility schedule (cleared when the schedule is switched off)
        isScheduled: !!values.isScheduled,
        visibleFrom: values.isScheduled && values.visibleFrom ? new Date(values.visibleFrom).toISOString() : null,
        visibleUntil: values.isScheduled && values.visibleUntil ? new Date(values.visibleUntil).toISOString() : null,
        autoDeleteOnExpiry: values.isScheduled ? !!values.autoDeleteOnExpiry : false,
      }

      // Only include trailer fields if they have values (prevent accidental wiping)
      if (trailerUrl) payload.trailerUrl = trailerUrl
      if (cloudflareTrailerUid) payload.cloudflareTrailerUid = cloudflareTrailerUid

      await updateMovie({ id, data: payload }).unwrap()
      setToastMessage('Movie updated successfully!')
      setToastVariant('success')
      setShowToast(true)
    } catch (err: any) {
      console.error(err)
      let msg = err?.data?.message || 'Failed to update movie'
      if (Array.isArray(err?.data?.errors) && err.data.errors.length > 0) {
        msg = err.data.errors.map((e: any) => e.message || e.path).join(', ')
      }
      setToastMessage(msg)
      setToastVariant('error')
      setShowToast(true)
    }
  }

  if (isLoading) {
    return (
      <div className="d-flex align-items-center gap-2 text-muted">
        <Spinner size="sm" animation="border" /> Loading movie...
      </div>
    )
  }

  if (isError || !movie) {
    return <div className="text-danger">Failed to load movie</div>
  }

  return (
    <>
      <h4 className="mb-3">Edit Movie</h4>
      <form
        onSubmit={handleSubmit(onSubmit, (invalid) => {
          setTab(tabOfErrors(invalid))
          setToastMessage('Please fill the highlighted fields')
          setToastVariant('error')
          setShowToast(true)
        })}>
        <Tab.Container activeKey={tab} onSelect={(k) => k && setTab(k)}>
          <Card>
            <CardBody className="p-3">
              <Nav variant="pills" className="gap-2 flex-wrap">
                {TABS.map((t, i) => (
                  <Nav.Item key={t.key}>
                    <Nav.Link as="button" type="button" eventKey={t.key} className="rounded-pill px-4 py-2">
                      {i + 1}. {t.label}
                    </Nav.Link>
                  </Nav.Item>
                ))}
              </Nav>
            </CardBody>
          </Card>
          <Tab.Content>
            <Tab.Pane eventKey="basic">
              <Card>
                <CardHeader>
                  <CardTitle as="h5" className="mb-0">
                    Basic Information
                  </CardTitle>
                </CardHeader>
                <CardBody className="p-4">
                  <Row className="g-4">
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Movie Name</label>
                        <Controller
                          control={control}
                          name="title"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter Title" />}
                        />
                        {errors.title && <p className="text-danger">{errors.title.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Original Title</label>
                        <Controller
                          control={control}
                          name="originalTitle"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter Original Title" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Short Description</label>
                        <Controller
                          control={control}
                          name="shortDesc"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="One-line summary" />}
                        />
                      </div>
                    </Col>
                    <Col lg={12}>
                      <div>
                        <label className="form-label">Description</label>
                        <Controller
                          control={control}
                          name="description"
                          render={({ field }) => <textarea {...field} className="form-control" rows={3} />}
                        />
                        {errors.description && <p className="text-danger">{errors.description.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Category</label>
                        <Controller
                          control={control}
                          name="category"
                          render={({ field }) => (
                            <Select
                              loading={isOptionsLoading}
                              options={withCurrent(opts?.category, movie.category)}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Category"
                            />
                          )}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Release Date</label>
                        <Controller
                          control={control}
                          name="releaseDate"
                          render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} />}
                        />
                        {errors.releaseDate && <p className="text-danger">{errors.releaseDate.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Genres</label>
                        <Controller
                          control={control}
                          name="PopularGenres"
                          render={({ field }) => (
                            <Select
                              multiple
                              loading={isOptionsLoading}
                              options={withCurrent(opts?.PopularGenres, movie.PopularGenres)}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Genres"
                            />
                          )}
                        />
                        {errors.PopularGenres && <p className="text-danger">{errors.PopularGenres.message as string}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Languages</label>
                        <Controller
                          control={control}
                          name="PopularLanguages"
                          render={({ field }) => (
                            <Select
                              multiple
                              loading={isOptionsLoading}
                              options={withCurrent(opts?.PopularLanguages, movie.PopularLanguages)}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Languages"
                            />
                          )}
                        />
                        {errors.PopularLanguages && <p className="text-danger">{errors.PopularLanguages.message as string}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Original Language</label>
                        <Controller
                          control={control}
                          name="originalLanguage"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="e.g. English" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Duration (minutes)</label>
                        <Controller
                          control={control}
                          name="duration"
                          render={({ field }) => <input {...field} type="number" min={1} className="form-control" placeholder="e.g. 120" />}
                        />
                        {errors.duration && <p className="text-danger">{errors.duration.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Status</label>
                        <Controller
                          control={control}
                          name="status"
                          render={({ field }) => (
                            <Select
                              options={(opts?.status ?? FALLBACK_STATUS).map((o) => ({ value: o.value, label: prettify(o.label) }))}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Status"
                            />
                          )}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Content Rating</label>
                        <Controller
                          control={control}
                          name="rating"
                          render={({ field }) => (
                            <Select
                              options={opts?.rating ?? FALLBACK_RATING}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Rating"
                            />
                          )}
                        />
                        {errors.rating && <p className="text-danger">{errors.rating.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Moviemart Rating</label>
                        <Controller
                          control={control}
                          name="imdbRating"
                          render={({ field }) => <input {...field} type="number" step="0.1" min={0} max={10} className="form-control" />}
                        />
                        {errors.imdbRating && <p className="text-danger">{errors.imdbRating.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Rotten Tomatoes Rating</label>
                        <Controller
                          control={control}
                          name="rottenTomatoesRating"
                          render={({ field }) => <input {...field} type="number" min={0} max={100} className="form-control" />}
                        />
                        {errors.rottenTomatoesRating && <p className="text-danger">{errors.rottenTomatoesRating.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Director</label>
                        <Controller
                          control={control}
                          name="director"
                          render={({ field }) => <input {...field} type="text" className="form-control" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Producer</label>
                        <Controller
                          control={control}
                          name="producer"
                          render={({ field }) => <input {...field} type="text" className="form-control" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Production Cost</label>
                        <Controller
                          control={control}
                          name="productionCost"
                          render={({ field }) => <input {...field} type="number" min={0} className="form-control" />}
                        />
                        {errors.productionCost && <p className="text-danger">{errors.productionCost.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Budget</label>
                        <Controller
                          control={control}
                          name="budget"
                          render={({ field }) => <input {...field} type="number" min={0} className="form-control" placeholder="Enter budget" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Box Office</label>
                        <Controller
                          control={control}
                          name="boxOffice"
                          render={({ field }) => <input {...field} type="number" min={0} className="form-control" placeholder="Enter box office" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">UA Certification</label>
                        <Controller
                          control={control}
                          name="uaCertification"
                          render={({ field }) => <input {...field} type="text" className="form-control" />}
                        />
                      </div>
                    </Col>
                    <Col lg={12}>
                      <div>
                        <label className="form-label">Formats</label>
                        <Controller
                          control={control}
                          name="formats"
                          render={({ field }) => {
                            const currentLower = (field.value || []).map((v: string) => v.toLowerCase())
                            const toggleFormat = (val: string) => {
                              if (currentLower.includes(val)) {
                                field.onChange(currentLower.filter((v: string) => v !== val))
                              } else {
                                field.onChange([...currentLower, val])
                              }
                            }
                            return (
                              <div className="d-flex flex-wrap gap-2 p-3 border rounded bg-light">
                                {FORMAT_OPTIONS.map((opt) => (
                                  <div
                                    key={opt.value}
                                    onClick={() => toggleFormat(opt.value)}
                                    className={`px-3 py-2 rounded-pill border ${
                                      currentLower.includes(opt.value)
                                        ? 'bg-primary text-white border-primary'
                                        : 'bg-white text-dark border-secondary'
                                    }`}
                                    style={{ cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500 }}>
                                    {opt.label}
                                  </div>
                                ))}
                              </div>
                            )
                          }}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Production Companies</label>
                        <Controller
                          control={control}
                          name="productionCompanies"
                          render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Distributors</label>
                        <Controller
                          control={control}
                          name="distributors"
                          render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Tags</label>
                        <Controller
                          control={control}
                          name="tags"
                          render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Awards</label>
                        <Controller
                          control={control}
                          name="awards"
                          render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Home Page Section</label>
                        <Controller
                          control={control}
                          name="homeSection"
                          render={({ field }) => (
                            <Select
                              loading={isOptionsLoading}
                              options={withCurrent(opts?.homeSection, movie.homeSection)}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="-- Not Featured on Home --"
                            />
                          )}
                        />
                        <small className="text-muted">Select a section to feature this movie on the home page</small>
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Home Page Section Title</label>
                        <Controller
                          control={control}
                          name="homeSectionTitle"
                          render={({ field }) => (
                            <Select
                              loading={isOptionsLoading}
                              options={withCurrent(opts?.homeSectionTitle, movie.homeSectionTitle)}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="-- No Section Title --"
                            />
                          )}
                        />
                      </div>
                    </Col>
                    <Col lg={4}>
                      <div>
                        <label className="form-label">Section Type</label>
                        <Controller
                          control={control}
                          name="sectionType"
                          render={({ field }) => (
                            <Select
                              options={(opts?.sectionType ?? FALLBACK_SECTION_TYPE).map((o) => ({ value: o.value, label: prettify(o.label) }))}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Section Type"
                            />
                          )}
                        />
                        <small className="text-muted">Vertical or horizontal card in the home page section</small>
                        {errors.sectionType && <p className="text-danger">{errors.sectionType.message}</p>}
                      </div>
                    </Col>
                    <Col lg={4}>
                      <div>
                        <label className="form-label">Order</label>
                        <Controller
                          control={control}
                          name="order"
                          render={({ field }) => <input {...field} type="number" min={0} step={1} className="form-control" placeholder="e.g. 1" />}
                        />
                        <small className="text-muted">Position inside the section (lower number comes first)</small>
                        {errors.order && <p className="text-danger">{errors.order.message}</p>}
                      </div>
                    </Col>
                    <Col lg={4}>
                      <div>
                        <label className="form-label d-block">Home Banner</label>
                        <Controller
                          control={control}
                          name="homeBanner"
                          render={({ field }) => (
                            <div className="form-check form-switch mt-2">
                              <input
                                type="checkbox"
                                role="switch"
                                className="form-check-input"
                                id="homeBanner"
                                checked={!!field.value}
                                onChange={(e) => field.onChange(e.target.checked)}
                                name={field.name}
                                ref={field.ref}
                              />
                              <label className="form-check-label" htmlFor="homeBanner">
                                {field.value ? 'True' : 'False'}
                              </label>
                            </div>
                          )}
                        />
                        <small className="text-muted">Show this movie in the home page banner</small>
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <Controller
                          control={control}
                          name="isActive"
                          render={({ field }) => (
                            <div className="form-check">
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={!!field.value}
                                onChange={(e) => field.onChange(e.target.checked)}
                                name={field.name}
                                ref={field.ref}
                              />
                              <label className="form-check-label">Is Active</label>
                            </div>
                          )}
                        />
                      </div>
                    </Col>
                  </Row>
                </CardBody>
              </Card>
            </Tab.Pane>
            <Tab.Pane eventKey="media">
              <Card>
                <CardHeader>
                  <CardTitle as="h5" className="mb-0">
                    Images & Trailer
                  </CardTitle>
                </CardHeader>
                <CardBody className="p-4">
                  <Row className="g-4">
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Horizontal Image</label>
                        <Controller
                          control={control}
                          name="posterUrl"
                          render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} height={140} />}
                        />
                        {errors.posterUrl && <p className="text-danger">{errors.posterUrl.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Vertical Image</label>
                        <Controller
                          control={control}
                          name="backdropUrl"
                          render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} height={200} />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Movie Name Image (title logo)</label>
                        <Controller
                          control={control}
                          name="MovieNameImg"
                          render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} height={60} />}
                        />
                      </div>
                    </Col>
                    <Col lg={12}>
                      <div>
                        <label className="form-label">Gallery Images</label>
                        <Controller
                          control={control}
                          name="galleryImages"
                          render={({ field }) => <ImageUpload multiple value={field.value} onChange={field.onChange} height={100} />}
                        />
                      </div>
                    </Col>
                    <Col lg={12}>
                      <div>
                        <label className="form-label">Trailer Video (Cloudflare Stream)</label>
                        <Card className="border-2 border-dashed mt-1">
                          <CardBody>
                            {trailerUrl && (
                              <div className="mb-3 p-2 bg-light rounded">
                                <small className="text-success">✅ Current trailer: {trailerUrl.substring(0, 60)}...</small>
                              </div>
                            )}
                            <CloudflareVideoUploader
                              onUploadComplete={(uid: string, url: string) => {
                                setTrailerUrl(url)
                                setCloudflareTrailerUid(uid)
                                setValue('trailerUrl', url, { shouldValidate: true })
                              }}
                              uploadType="trailer"
                              existingUid={cloudflareTrailerUid}
                            />
                          </CardBody>
                        </Card>
                      </div>
                    </Col>
                  </Row>
                </CardBody>
              </Card>
            </Tab.Pane>
            <Tab.Pane eventKey="people">
              <Card>
                <CardHeader className="d-flex justify-content-between align-items-center bg-light">
                  <CardTitle as="h5" className="mb-0">
                    <span className="me-2">🎭</span> Cast Details
                  </CardTitle>
                  <button type="button" className="btn btn-sm btn-primary d-flex align-items-center gap-1" onClick={addCast}>
                    <span>+</span> Add Cast
                  </button>
                </CardHeader>
                <CardBody>
                  <Row className="g-3">
                    {cast.map((member, index) => (
                      <Col lg={6} key={`cast-${index}`}>
                        <div className="p-3 border rounded bg-light position-relative">
                          {cast.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger position-absolute"
                              style={{ top: 8, right: 8 }}
                              onClick={() => removeCast(index)}>
                              ✕
                            </button>
                          )}
                          <div className="d-flex gap-3">
                            <div style={{ width: 130 }}>
                              <ImageUpload value={member.image} onChange={(url) => handleCastChange(index, 'image', url)} height={80} />
                            </div>
                            <div className="grow">
                              <div className="mb-2">
                                <label className="form-label small mb-1">Name</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={member.name}
                                  onChange={(e) => handleCastChange(index, 'name', e.target.value)}
                                  placeholder="Enter name"
                                />
                              </div>
                              <div>
                                <label className="form-label small mb-1">Role / Type</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={member.type || ''}
                                  onChange={(e) => handleCastChange(index, 'type', e.target.value)}
                                  placeholder="e.g. Lead Actor"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </Col>
                    ))}
                  </Row>
                </CardBody>
              </Card>
              <Card>
                <CardHeader className="d-flex justify-content-between align-items-center bg-light">
                  <CardTitle as="h5" className="mb-0">
                    <span className="me-2">🎬</span> Crew Details
                  </CardTitle>
                  <button type="button" className="btn btn-sm btn-primary d-flex align-items-center gap-1" onClick={addCrew}>
                    <span>+</span> Add Crew
                  </button>
                </CardHeader>
                <CardBody>
                  <Row className="g-3">
                    {crew.map((member, index) => (
                      <Col lg={6} key={`crew-${index}`}>
                        <div className="p-3 border rounded bg-light position-relative">
                          {crew.length > 1 && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger position-absolute"
                              style={{ top: 8, right: 8 }}
                              onClick={() => removeCrew(index)}>
                              ✕
                            </button>
                          )}
                          <div className="d-flex gap-3">
                            <div style={{ width: 130 }}>
                              <ImageUpload value={member.image} onChange={(url) => handleCrewChange(index, 'image', url)} height={80} />
                            </div>
                            <div className="grow">
                              <div className="mb-2">
                                <label className="form-label small mb-1">Name</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={member.name}
                                  onChange={(e) => handleCrewChange(index, 'name', e.target.value)}
                                  placeholder="Enter name"
                                />
                              </div>
                              <div>
                                <label className="form-label small mb-1">Designation</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={member.designation || ''}
                                  onChange={(e) => handleCrewChange(index, 'designation', e.target.value)}
                                  placeholder="e.g. Director, Producer"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </Col>
                    ))}
                  </Row>
                </CardBody>
              </Card>
            </Tab.Pane>
            <Tab.Pane eventKey="company">
              <Card>
                <CardHeader className="bg-light">
                  <CardTitle as="h5" className="mb-0">
                    <span className="me-2">🏢</span> Company Details
                  </CardTitle>
                </CardHeader>
                <CardBody>
                  <Row>
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">Production House</label>
                        <Controller
                          control={control}
                          name="productionhouse"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter production house" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">Website (optional)</label>
                        <Controller
                          control={control}
                          name="website"
                          render={({ field }) => <input {...field} type="url" className="form-control" placeholder="https://example.com" />}
                        />
                      </div>
                    </Col>
                    <Col lg={12}>
                      <div className="mb-3">
                        <label className="form-label">Address</label>
                        <Controller
                          control={control}
                          name="address"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter address" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">State</label>
                        <Controller
                          control={control}
                          name="state"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter state" />}
                        />
                      </div>
                    </Col>
                    {/* Country of origin (movie.country, required) */}
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">Country</label>
                        <Controller
                          control={control}
                          name="country"
                          render={({ field }) => (
                            <Select
                              options={Array.from(new Set([...MOVIE_COUNTRIES, ...(countryWatch ? [countryWatch] : [])])).map((v) => ({
                                value: v,
                                label: v,
                              }))}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Country"
                            />
                          )}
                        />
                        {errors.country && <p className="text-danger">{errors.country.message}</p>}
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">Phone Number</label>
                        <Controller
                          control={control}
                          name="phone"
                          render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter phone number" />}
                        />
                      </div>
                    </Col>
                    <Col lg={6}>
                      <div className="mb-3">
                        <label className="form-label">Email</label>
                        <Controller
                          control={control}
                          name="email"
                          render={({ field }) => <input {...field} type="email" className="form-control" placeholder="Enter email" />}
                        />
                      </div>
                    </Col>
                  </Row>
                </CardBody>
              </Card>
            </Tab.Pane>
            <Tab.Pane eventKey="pricing">
              <Card>
                <CardHeader>
                  <CardTitle as="h5" className="mb-0">
                    Trade & Visibility
                  </CardTitle>
                </CardHeader>
                <CardBody className="p-4">
                  <Row className="g-4">
                    <Col lg={6}>
                      <div>
                        <label className="form-label">Trade Status</label>
                        <Controller
                          control={control}
                          name="tradeStatus"
                          render={({ field }) => (
                            <Select
                              options={(opts?.tradeStatus ?? FALLBACK_TRADE_STATUS).map((o) => ({ value: o.value, label: prettify(o.label) }))}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Select Trade Status"
                            />
                          )}
                        />
                        <small className="text-muted">Status badge shown on Film Trade cards</small>
                      </div>
                    </Col>
                    <Col lg={12}>
                      <Card className="border-warning mb-3">
                        <CardHeader className="bg-warning bg-opacity-10 d-flex align-items-center justify-content-between">
                          <div>
                            <h6 className="mb-0">📅 Visibility Schedule (Time-Limited Trade)</h6>
                            <small className="text-muted">Set when this movie should be visible and when it expires</small>
                          </div>
                          <div className="form-check form-switch">
                            <Controller
                              control={control}
                              name="isScheduled"
                              render={({ field }) => (
                                <input
                                  type="checkbox"
                                  className="form-check-input"
                                  id="isScheduled"
                                  checked={!!field.value}
                                  onChange={(e) => field.onChange(e.target.checked)}
                                />
                              )}
                            />
                            <label className="form-check-label" htmlFor="isScheduled">
                              Enable Schedule
                            </label>
                          </div>
                        </CardHeader>
                        <Controller
                          control={control}
                          name="isScheduled"
                          render={({ field: { value: isScheduled } }) => (
                            <>
                              {isScheduled && (
                                <CardBody>
                                  <Row className="g-3">
                                    <Col md={4}>
                                      <label className="form-label">📆 Visible From</label>
                                      <Controller
                                        control={control}
                                        name="visibleFrom"
                                        render={({ field }) => (
                                          <DatePicker withTime value={field.value} onChange={field.onChange} invalid={!!errors.visibleFrom} />
                                        )}
                                      />
                                      {errors.visibleFrom && <div className="invalid-feedback d-block">{errors.visibleFrom.message}</div>}
                                      <small className="text-muted d-block mt-1">Movie becomes visible from this date/time</small>
                                    </Col>
                                    <Col md={4}>
                                      <label className="form-label">📆 Visible Until (Expiry)</label>
                                      <Controller
                                        control={control}
                                        name="visibleUntil"
                                        render={({ field }) => (
                                          <DatePicker withTime value={field.value} onChange={field.onChange} invalid={!!errors.visibleUntil} />
                                        )}
                                      />
                                      {errors.visibleUntil && <div className="invalid-feedback d-block">{errors.visibleUntil.message}</div>}
                                      <small className="text-muted d-block mt-1">Movie expires and becomes hidden after this date/time</small>
                                    </Col>
                                    <Col md={4}>
                                      <div className="form-check mt-4 pt-2">
                                        <Controller
                                          control={control}
                                          name="autoDeleteOnExpiry"
                                          render={({ field }) => (
                                            <input
                                              type="checkbox"
                                              className="form-check-input"
                                              id="autoDeleteOnExpiry"
                                              checked={!!field.value}
                                              onChange={(e) => field.onChange(e.target.checked)}
                                            />
                                          )}
                                        />
                                        <label className="form-check-label text-danger fw-medium" htmlFor="autoDeleteOnExpiry">
                                          🗑️ Auto-delete on expiry
                                        </label>
                                        <small className="text-danger d-block mt-1">Warning: Movie will be permanently deleted after expiry</small>
                                      </div>
                                    </Col>
                                  </Row>
                                </CardBody>
                              )}
                            </>
                          )}
                        />
                      </Card>
                    </Col>
                  </Row>
                </CardBody>
              </Card>
              <Card>
                <CardHeader className="d-flex justify-content-between align-items-center bg-light">
                  <CardTitle as="h5" className="mb-0">
                    <span className="me-2">💰</span> Country-wise Asking Price
                  </CardTitle>
                  <button type="button" className="btn btn-sm btn-primary d-flex align-items-center gap-1" onClick={addCountryPricing}>
                    <span>+</span> Add Country
                  </button>
                </CardHeader>
                <CardBody>
                  <p className="text-muted mb-3">Set different asking prices for film rights in different countries</p>
                  {countryPricing.map((pricing, index) => (
                    <Row key={`pricing-${index}`} className="g-3 align-items-end mb-3 p-3 bg-light rounded position-relative">
                      {countryPricing.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger position-absolute"
                          style={{ top: 8, right: 8, width: 30 }}
                          onClick={() => removeCountryPricing(index)}>
                          ✕
                        </button>
                      )}
                      <Col lg={3} md={6}>
                        <label className="form-label">Country</label>
                        <Select
                          options={COUNTRY_OPTIONS.map((c) => ({ value: c.code, label: c.name }))}
                          value={pricing.countryCode}
                          placeholder="Select Country"
                          onChange={(code) => {
                            const selected = COUNTRY_OPTIONS.find((c) => c.code === code)
                            handleCountryPricingChange(index, {
                              countryCode: selected?.code ?? '',
                              countryName: selected?.name ?? '',
                              currency: selected?.currency ?? '',
                            })
                          }}
                        />
                      </Col>
                      <Col lg={2} md={3}>
                        <label className="form-label">Currency</label>
                        <input type="text" className="form-control" value={pricing.currency} readOnly placeholder="Auto" />
                      </Col>
                      <Col lg={2} md={3}>
                        <label className="form-label">Asking Price</label>
                        <input
                          type="number"
                          className="form-control"
                          value={pricing.askingPrice}
                          onChange={(e) => handleCountryPricingChange(index, { askingPrice: Number(e.target.value) })}
                          placeholder="0"
                          min="0"
                        />
                      </Col>
                      <Col lg={2} md={3}>
                        <label className="form-label">Negotiable</label>
                        <div className="form-check mt-2">
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={pricing.negotiable}
                            onChange={(e) => handleCountryPricingChange(index, { negotiable: e.target.checked })}
                          />
                          <label className="form-check-label">Yes</label>
                        </div>
                      </Col>
                      <Col lg={3} md={6}>
                        <label className="form-label">Notes</label>
                        <input
                          type="text"
                          className="form-control"
                          value={pricing.notes}
                          onChange={(e) => handleCountryPricingChange(index, { notes: e.target.value })}
                          placeholder="Optional notes"
                        />
                      </Col>
                    </Row>
                  ))}
                </CardBody>
              </Card>
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 p-3 mb-3 bg-light rounded-3">
          <Button
            type="button"
            variant="outline-secondary"
            className="px-4"
            disabled={tab === TABS[0].key}
            onClick={() => setTab(TABS[TABS.findIndex((t) => t.key === tab) - 1].key)}>
            Back
          </Button>
          <div className="d-flex gap-3">
            <Button
              type="button"
              variant="outline-primary"
              className="px-4"
              disabled={tab === TABS[TABS.length - 1].key}
              onClick={() => setTab(TABS[TABS.findIndex((t) => t.key === tab) + 1].key)}>
              Next
            </Button>
            <Button type="submit" variant="success" className="px-5" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Update Movie'}
            </Button>
          </div>
        </div>
      </form>
      <ToastContainer className="p-3" position="top-end" style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999 }}>
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3000} autohide bg={toastVariant}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default MoviesEditForm
