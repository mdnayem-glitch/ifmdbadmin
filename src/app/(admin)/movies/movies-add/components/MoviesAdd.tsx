'use client'
import { yupResolver } from '@hookform/resolvers/yup'
import React, { useEffect, useRef, useState } from 'react'
import * as yup from 'yup'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row, Toast, ToastContainer, Spinner, Tab, Nav } from 'react-bootstrap'
import { Control, Controller, UseFormSetValue, useForm } from 'react-hook-form'
import { useRouter } from 'next/navigation'
import { useCreateMovieMutation, useGetMovieFormOptionsQuery } from '@/store/moviesApi'
import type { SelectOption } from '@/store/moviesApi'
import { useUploadSingleMutation } from '@/store/uploadApi'
import CloudflareVideoUploader from '@/components/CloudflareVideoUploader'

// ===================== Small reusable pieces =====================

type CastItem = { name: string; type: string; image: string | null }
type CrewItem = { name: string; designation: string; image: string | null }
type PricingItem = {
  countryCode: string
  countryName: string
  currency: string
  askingPrice: number
  negotiable: boolean
  notes: string
}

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

// Removes blanks and repeats, ignoring case and extra spaces ("Hindi" = " hindi ")
const unique = (list: any[] = []): string[] => {
  const seen = new Map<string, string>()
  list.forEach((item) => {
    const v = String(item ?? '').trim()
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v)
  })
  return Array.from(seen.values())
}

// "Type and press Enter" list input (used for companies, distributors, languages, tags, awards)
const TagInput = ({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) => {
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
          placeholder="Type and press Enter"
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
        <span className="text-muted flex-shrink-0">{loading ? <Spinner size="sm" animation="border" /> : open ? '▴' : '▾'}</span>
      </div>

      {open && (
        <div
          className="position-absolute start-0 w-100 bg-body border rounded-3 shadow"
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
              <button
                type="button"
                className="dropdown-item rounded-2 text-muted flex-shrink-0"
                style={{ padding: '10px 12px' }}
                onClick={() => pick('')}>
                Clear selection
              </button>
            )}
            {filtered.map((o) => (
              <button
                type="button"
                key={o.value}
                className={`dropdown-item rounded-2 d-flex justify-content-between align-items-center text-wrap flex-shrink-0 ${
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
          <div key={`${url}-${i}`} className="position-relative border rounded-3 bg-light p-1">
            <img src={url} alt="Uploaded preview" className="rounded-2" style={{ height, maxWidth: '100%', objectFit: 'contain' }} />
            <button
              type="button"
              className="btn btn-danger btn-sm position-absolute top-0 end-0 rounded-circle py-0 px-2"
              aria-label="Remove image"
              onClick={() => remove(url)}>
              ×
            </button>
          </div>
        ))}
      </div>

      <label
        className="d-flex justify-content-center align-items-center gap-2 border border-2 rounded-3 p-3 text-muted w-100"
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

// ===================== Countries & tabs =====================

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

// ===================== Form sections =====================

type GeneralInformationCardProps = {
  control: Control<any>
  setImage: React.Dispatch<React.SetStateAction<File | null>>
  errors: any
  setValue: UseFormSetValue<any>
  trailerUrl: string
  setTrailerUrl: React.Dispatch<React.SetStateAction<string>>
  cloudflareTrailerUid: string
  setCloudflareTrailerUid: React.Dispatch<React.SetStateAction<string>>
  tab: string
  setTab: (key: string) => void
}

const GeneralInformationCard = ({
  control,
  errors,
  setValue,
  trailerUrl,
  setTrailerUrl,
  cloudflareTrailerUid,
  setCloudflareTrailerUid,
  tab,
  setTab,
}: GeneralInformationCardProps) => {
  // All dropdown options (DB refs + model enums) in one call
  const { data: opts, isLoading: isOptionsLoading } = useGetMovieFormOptionsQuery()

  // cast
  const [cast, setcast] = useState<CastItem[]>([{ name: '', type: '', image: null }])
  const addCast = () => setcast((prev) => [...prev, { name: '', type: '', image: null }])
  const handleChange = (index: number, field: keyof CastItem, value: any) => {
    setcast((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  // crew
  const [crew, setCrew] = useState<CrewItem[]>([{ name: '', designation: '', image: null }])
  const addCrew = () => setCrew((prev) => [...prev, { name: '', designation: '', image: null }])
  const handleChangeCrew = (index: number, field: keyof CrewItem, value: any) => {
    setCrew((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  // Country pricing
  const emptyPricing: PricingItem = { countryCode: '', countryName: '', currency: '', askingPrice: 0, negotiable: true, notes: '' }
  const [countryPricing, setCountryPricing] = useState<PricingItem[]>([emptyPricing])
  const addCountryPricing = () => setCountryPricing((prev) => [...prev, { ...emptyPricing }])
  const removeCountryPricing = (index: number) => setCountryPricing((prev) => prev.filter((_, i) => i !== index))
  const handleCountryPricingChange = (index: number, patch: Partial<PricingItem>) => {
    setCountryPricing((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], ...patch }
      return updated
    })
  }

  useEffect(() => {
    // Expose cast, crew, and countryPricing to parent form values
    setValue('cast', cast)
    setValue('crew', crew)
    setValue('countryPricing', countryPricing)
  }, [cast, crew, countryPricing, setValue])

  return (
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
                    {errors?.title && <p className="text-danger">{errors.title.message}</p>}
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
                      render={({ field }) => <textarea {...field} className="form-control" placeholder="Enter description" />}
                    />
                    {errors?.description && <p className="text-danger">{errors.description.message}</p>}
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
                          options={opts?.category}
                          value={field.value}
                          onChange={field.onChange}
                          loading={isOptionsLoading}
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
                    {errors?.releaseDate && <p className="text-danger">{errors.releaseDate.message}</p>}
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
                          options={opts?.PopularGenres}
                          value={field.value}
                          onChange={field.onChange}
                          loading={isOptionsLoading}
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
                          options={opts?.PopularLanguages}
                          value={field.value}
                          onChange={field.onChange}
                          loading={isOptionsLoading}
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
                    {errors?.duration && <p className="text-danger">{errors.duration.message}</p>}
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
                        <Select options={opts?.rating ?? FALLBACK_RATING} value={field.value} onChange={field.onChange} placeholder="Select Rating" />
                      )}
                    />
                    {errors?.rating && <p className="text-danger">{errors.rating.message}</p>}
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Moviemart Rating</label>
                    <Controller
                      control={control}
                      name="imdbRating"
                      render={({ field }) => (
                        <input
                          {...field}
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          className="form-control"
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        />
                      )}
                    />
                    {errors?.imdbRating && <p className="text-danger">{errors.imdbRating.message}</p>}
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Rotten Tomatoes Rating</label>
                    <Controller
                      control={control}
                      name="rottenTomatoesRating"
                      render={({ field }) => <input {...field} type="number" step="1" min={0} max={100} className="form-control" />}
                    />
                    {errors?.rottenTomatoesRating && <p className="text-danger">{errors.rottenTomatoesRating.message}</p>}
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Director</label>
                    <Controller
                      control={control}
                      name="director"
                      render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter Director" />}
                    />
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Producer</label>
                    <Controller
                      control={control}
                      name="producer"
                      render={({ field }) => <input {...field} type="text" className="form-control" placeholder="Enter Producer" />}
                    />
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Production Cost</label>
                    <Controller
                      control={control}
                      name="productionCost"
                      render={({ field }) => <input {...field} type="number" min={0} className="form-control" placeholder="Enter Production Cost" />}
                    />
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
                      render={({ field }) => <input {...field} type="text" className="form-control" placeholder="" />}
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
                        const formatOptions = [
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
                        const toggleFormat = (val: string) => {
                          const current = field.value || []
                          if (current.includes(val)) {
                            field.onChange(current.filter((v: string) => v !== val))
                          } else {
                            field.onChange([...current, val])
                          }
                        }
                        return (
                          <div className="d-flex flex-wrap gap-2 p-3 border rounded bg-light">
                            {formatOptions.map((opt) => (
                              <div
                                key={opt.value}
                                onClick={() => toggleFormat(opt.value)}
                                className={`px-3 py-2 rounded-pill border ${
                                  (field.value || []).includes(opt.value)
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
                    <Controller control={control} name="tags" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} />
                  </div>
                </Col>
                <Col lg={6}>
                  <div>
                    <label className="form-label">Awards</label>
                    <Controller control={control} name="awards" render={({ field }) => <TagInput value={field.value} onChange={field.onChange} />} />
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
                          options={opts?.homeSection}
                          value={field.value}
                          onChange={field.onChange}
                          loading={isOptionsLoading}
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
                          options={opts?.homeSectionTitle}
                          value={field.value}
                          onChange={field.onChange}
                          loading={isOptionsLoading}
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
                    {errors?.sectionType && <p className="text-danger">{errors.sectionType.message}</p>}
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
                    {errors?.order && <p className="text-danger">{errors.order.message}</p>}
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
                            onBlur={field.onBlur}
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
                            onBlur={field.onBlur}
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
                    {errors?.posterUrl && <p className="text-danger">{errors.posterUrl.message}</p>}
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
                  <Card className="border-2 border-dashed">
                    <CardBody>
                      <h6 className="mb-3">🎬 Trailer Upload (Cloudflare Stream)</h6>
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
                          setValue('cloudflareTrailerUid', uid, { shouldValidate: true })
                        }}
                        uploadType="trailer"
                        existingUid={cloudflareTrailerUid}
                      />
                    </CardBody>
                  </Card>
                </Col>
              </Row>
            </CardBody>
          </Card>
        </Tab.Pane>
        <Tab.Pane eventKey="people">
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center">
              <CardTitle as="h4">Cast Details</CardTitle>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={addCast}>
                +
              </button>
            </CardHeader>

            <CardBody>
              {cast.map((member, index) => (
                <Row key={`cast-${index}`} className="g-3 align-items-end mb-4">
                  <Col lg={4}>
                    <label className="form-label">Image</label>
                    <ImageUpload value={member.image} onChange={(url) => handleChange(index, 'image', url)} height={80} />
                  </Col>

                  <Col lg={3}>
                    <label className="form-label">Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={member.name}
                      onChange={(e) => handleChange(index, 'name', e.target.value)}
                      placeholder="Enter name"
                    />
                  </Col>

                  <Col lg={3}>
                    <label className="form-label">Designation</label>
                    <input
                      type="text"
                      className="form-control"
                      value={member.type}
                      onChange={(e) => handleChange(index, 'type', e.target.value)}
                      placeholder="Enter designation"
                    />
                  </Col>

                  <Col lg={1}>
                    {cast.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline-danger w-100"
                        onClick={() => setcast((prev) => prev.filter((_, i) => i !== index))}>
                        ✕
                      </button>
                    )}
                  </Col>
                </Row>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center">
              <CardTitle as="h4">Crew Details</CardTitle>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={addCrew}>
                +
              </button>
            </CardHeader>

            <CardBody>
              {crew.map((member, index) => (
                <Row key={`crew-${index}`} className="g-3 align-items-end mb-4">
                  <Col lg={4}>
                    <label className="form-label">Image</label>
                    <ImageUpload value={member.image} onChange={(url) => handleChangeCrew(index, 'image', url)} height={80} />
                  </Col>

                  <Col lg={3}>
                    <label className="form-label">Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={member.name}
                      onChange={(e) => handleChangeCrew(index, 'name', e.target.value)}
                      placeholder="Enter name"
                    />
                  </Col>

                  <Col lg={3}>
                    <label className="form-label">Designation</label>
                    <input
                      type="text"
                      className="form-control"
                      value={member.designation}
                      onChange={(e) => handleChangeCrew(index, 'designation', e.target.value)}
                      placeholder="Enter designation"
                    />
                  </Col>

                  <Col lg={1}>
                    {crew.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline-danger w-100"
                        onClick={() => setCrew((prev) => prev.filter((_, i) => i !== index))}>
                        ✕
                      </button>
                    )}
                  </Col>
                </Row>
              ))}
            </CardBody>
          </Card>
        </Tab.Pane>
        <Tab.Pane eventKey="company">
          <Card>
            <CardHeader>
              <CardTitle as="h4">Company Details</CardTitle>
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
                    {errors?.productionhouse && <p className="text-danger">{errors.productionhouse.message}</p>}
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
                    {errors?.address && <p className="text-danger">{errors.address.message}</p>}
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
                          options={MOVIE_COUNTRIES.map((v) => ({ value: v, label: v }))}
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Select Country"
                        />
                      )}
                    />
                    {errors?.country && <p className="text-danger">{errors.country.message}</p>}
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
                  <Card className="border-warning">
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
            <CardHeader className="d-flex justify-content-between align-items-center">
              <CardTitle as="h4">Country-wise Asking Price</CardTitle>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={addCountryPricing}>
                + Add Country
              </button>
            </CardHeader>

            <CardBody>
              <p className="text-muted mb-3">Set different asking prices for film rights in different countries</p>
              {countryPricing.map((pricing, index) => (
                <Row key={`pricing-${index}`} className="g-3 align-items-end mb-3 p-3 bg-light rounded">
                  <Col lg={3}>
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

                  <Col lg={2}>
                    <label className="form-label">Currency</label>
                    <input type="text" className="form-control" value={pricing.currency} readOnly placeholder="Auto" />
                  </Col>

                  <Col lg={2}>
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

                  <Col lg={2}>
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

                  <Col lg={2}>
                    <label className="form-label">Notes</label>
                    <input
                      type="text"
                      className="form-control"
                      value={pricing.notes}
                      onChange={(e) => handleCountryPricingChange(index, { notes: e.target.value })}
                      placeholder="Optional"
                    />
                  </Col>

                  <Col lg={1}>
                    {countryPricing.length > 1 && (
                      <button type="button" className="btn btn-outline-danger w-100" onClick={() => removeCountryPricing(index)}>
                        ✕
                      </button>
                    )}
                  </Col>
                </Row>
              ))}
            </CardBody>
          </Card>
        </Tab.Pane>
      </Tab.Content>
    </Tab.Container>
  )
}

// ===================== Page =====================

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

const MoviesAdd = () => {
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)

  const [image, setImage] = React.useState<File | null>(null)
  const [trailerUrl, setTrailerUrl] = useState('')
  const [cloudflareTrailerUid, setCloudflareTrailerUid] = useState('')
  const router = useRouter()
  const [tab, setTab] = useState('basic')
  const { data: opts } = useGetMovieFormOptionsQuery()

  const [createMovies, { isLoading }] = useCreateMovieMutation()

  const messageSchema = yup.object({
    title: yup.string().required('Please enter title'),
    originalTitle: yup.string().optional(),
    MovieNameImg: yup.string().optional(),
    shortDesc: yup.string().optional(),
    description: yup.string().required('Please enter description'),
    releaseDate: yup.string().required('Please select release date'),
    duration: yup.number().typeError('Please enter duration').min(1, 'Duration must be at least 1 minute').required('Please enter duration'),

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

    originalLanguage: yup.string().optional(),
    country: yup.string().required('Please select country'),
    rating: yup.string().oneOf(['G', 'PG', 'PG-13', 'R', 'NC-17', 'NR'], 'Invalid rating').required('Please select rating'),
    imdbRating: yup
      .number()
      .typeError('Moviemart rating must be a number')
      .min(0, 'Moviemart rating must be at least 0')
      .max(10, 'Moviemart rating must be 10 or less')
      .required('Please enter Moviemart rating'),
    rottenTomatoesRating: optionalNumber().max(100, 'Must be 100 or less'),
    posterUrl: yup.string().url('Please enter a valid URL').required('Please upload the horizontal image'),
    // plain strings: the form default is '' and yup's url() rejects ''
    trailerUrl: yup.string().optional(),
    cloudflareTrailerUid: yup.string().optional(),
    backdropUrl: yup.string().optional(),
    galleryImages: yup.array().of(yup.string()).optional(),
    budget: optionalNumber(),
    boxOffice: optionalNumber(),
    productionCompanies: yup.array().of(yup.string()).optional(),
    distributors: yup.array().of(yup.string()).optional(),
    formats: yup.array().of(yup.string()).optional(),
    status: yup.string().oneOf(['', 'upcoming', 'released', 'in_production'], 'Invalid status').optional(),
    tags: yup.array().of(yup.string()).optional(),
    awards: yup.array().of(yup.string()).optional(),
    director: yup.string().optional(),
    producer: yup.string().optional(),
    productionCost: optionalNumber(),
    uaCertification: yup.string().optional(),
    isActive: yup.boolean().optional(),
    tradeStatus: yup.string().oneOf(['get_it_now', 'sold_out', 'out_of_stock', 'coming_soon', 'limited_offer', 'negotiating']).default('get_it_now'),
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
  })

  const {
    reset,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<any>({
    resolver: yupResolver(messageSchema) as any,
    defaultValues: {
      title: '',
      originalTitle: '',
      MovieNameImg: '',
      shortDesc: '',
      posterUrl: '',
      backdropUrl: '',
      trailerUrl: '',
      cloudflareTrailerUid: '',
      galleryImages: [],
      category: '',
      PopularGenres: [],
      PopularLanguages: [],
      homeSection: '',
      homeSectionTitle: '',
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
      budget: '',
      boxOffice: '',
      productionCompanies: [],
      distributors: [],
      originalLanguage: '',
      duration: 0,
      tags: [],
      awards: [],
      uaCertification: '',
      description: '',
      isActive: true,
      productionhouse: '',
      website: '',
      address: '',
      state: '',
      country: '',
      phone: '',
      email: '',
      cast: [],
      crew: [],
      countryPricing: [],
      tradeStatus: 'get_it_now',
      isScheduled: false,
      visibleFrom: '',
      visibleUntil: '',
      autoDeleteOnExpiry: false,
    },
  })

  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  const onSubmit = async (data: any) => {
    try {
      const payload = {
        title: data.title,
        originalTitle: data.originalTitle,
        MovieNameImg: data.MovieNameImg,
        shortDesc: data.shortDesc,
        description: data.description,
        releaseDate: data.releaseDate,
        duration: Number(data.duration),

        // Dropdown references: ObjectId or null (backend also accepts "")
        category: data.category || null,
        homeSection: data.homeSection || null,
        homeSectionTitle: data.homeSectionTitle || null,
        PopularGenres: data.PopularGenres || [],
        PopularLanguages: data.PopularLanguages || [],

        // Home page placement
        sectionType: data.sectionType || 'vertical',
        order: Number(data.order) || 0,
        homeBanner: !!data.homeBanner,

        genres: unique(labelsFor(opts?.PopularGenres, data.PopularGenres)).map((x) => x.toLowerCase()),
        languages: unique(labelsFor(opts?.PopularLanguages, data.PopularLanguages)),
        originalLanguage: data.originalLanguage,
        country: data.country,
        rating: data.rating,
        imdbRating: Number(data.imdbRating),
        rottenTomatoesRating: data.rottenTomatoesRating,
        posterUrl: data.posterUrl,
        backdropUrl: data.backdropUrl,
        trailerUrl: trailerUrl || data.trailerUrl,
        cloudflareTrailerUid: cloudflareTrailerUid || data.cloudflareTrailerUid,
        galleryImages: data.galleryImages,
        budget: data.budget,
        boxOffice: data.boxOffice,
        productionCompanies: data.productionCompanies,
        distributors: data.distributors,
        formats: data.formats,
        status: data.status || undefined,
        tags: data.tags,
        awards: data.awards,
        director: data.director,
        producer: data.producer,
        productionCost: data.productionCost,
        uaCertification: data.uaCertification,
        isActive: data.isActive,
        // matches the model's company sub-document (no `country` here)
        company: {
          productionHouse: data.productionhouse || '',
          website: data.website || '',
          address: data.address || '',
          state: data.state || '',
          phone: data.phone || '',
          email: data.email || '',
        },
        cast: (data.cast || []).filter((c: any) => c.name?.trim()).map((c: any) => ({ name: c.name, type: c.type || '', image: c.image || '' })),
        crew: (data.crew || [])
          .filter((c: any) => c.name?.trim())
          .map((c: any) => ({ name: c.name, designation: c.designation || '', image: c.image || '' })),
        tradeStatus: data.tradeStatus || 'get_it_now',
        countryPricing: (data.countryPricing || [])
          .filter((p: any) => p.countryCode)
          .map((p: any) => ({
            countryCode: p.countryCode,
            countryName: p.countryName,
            currency: p.currency,
            askingPrice: Number(p.askingPrice) || 0,
            negotiable: p.negotiable,
            notes: p.notes || '',
          })),
        // Visibility Schedule
        isScheduled: data.isScheduled,
        visibleFrom: data.isScheduled && data.visibleFrom ? new Date(data.visibleFrom).toISOString() : null,
        visibleUntil: data.isScheduled && data.visibleUntil ? new Date(data.visibleUntil).toISOString() : null,
        autoDeleteOnExpiry: data.isScheduled ? data.autoDeleteOnExpiry : false,
      }

      // send JSON object (not FormData)
      const result = await createMovies(payload).unwrap()
      console.log('✅ Movie created:', result)

      showMessage('Movie created successfully!', 'success')
      reset()
      setTrailerUrl('')
      setCloudflareTrailerUid('')
      router.push('/movies/movies-list')
    } catch (err: any) {
      console.error('❌ Error submitting movie:', err)
      let msg = err?.data?.message || 'Failed to create movie'
      if (Array.isArray(err?.data?.errors) && err.data.errors.length > 0) {
        msg = err.data.errors.map((e: any) => e.message || e.path).join(', ')
      }
      showMessage(msg, 'error')
    }
  }

  return (
    <>
      <form
        onSubmit={handleSubmit(onSubmit, (invalid) => {
          setTab(tabOfErrors(invalid))
          showMessage('Please fill the highlighted fields', 'error')
        })}>
        <GeneralInformationCard
          control={control}
          setImage={setImage}
          errors={errors}
          setValue={setValue}
          trailerUrl={trailerUrl}
          setTrailerUrl={setTrailerUrl}
          cloudflareTrailerUid={cloudflareTrailerUid}
          setCloudflareTrailerUid={setCloudflareTrailerUid}
          tab={tab}
          setTab={setTab}
        />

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
            <Button variant="success" type="submit" className="px-5" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save'}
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

export default MoviesAdd
