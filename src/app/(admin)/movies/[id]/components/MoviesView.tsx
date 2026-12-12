'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { Card, CardBody, Carousel, CarouselItem, Col, ListGroup, Row, Spinner } from 'react-bootstrap'
import { useParams } from 'next/navigation'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useGetMoviesByIdQuery, type IMovies, type MovieStatus, type TradeStatus } from '@/store/moviesApi'

// ===================== Helpers =====================

const STATUS_BADGE: Record<MovieStatus, { label: string; className: string }> = {
  upcoming: { label: 'Upcoming', className: 'bg-info' },
  released: { label: 'Released', className: 'bg-success' },
  in_production: { label: 'In Production', className: 'bg-warning text-dark' },
}

const TRADE_STATUS_LABEL: Record<TradeStatus, string> = {
  get_it_now: 'Get It Now',
  sold_out: 'Sold Out',
  out_of_stock: 'Out of Stock',
  coming_soon: 'Coming Soon',
  limited_offer: 'Limited Offer',
  negotiating: 'Negotiating',
}

const ACTOR_ROLES = ['actor', 'actress']

// Fields checked (in order) for a readable name on a populated reference
const REF_LABEL_KEYS = ['title', 'name', 'sectionName', 'sectionTitle', 'genre', 'language', 'label']

// "imax_3d" -> "IMAX 3D"
const formatLabel = (value: string) => value.replace(/_/g, ' ').toUpperCase()

// "music_director" -> "Music Director"
const roleLabel = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const formatDate = (value?: string | null, withTime = false) => {
  if (!value) return '—'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}

// 135 -> "2h 15m"
const formatDuration = (minutes?: number) => {
  if (!minutes || minutes <= 0) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

const formatMoney = (value?: number) => (typeof value === 'number' ? value.toLocaleString() : '—')

// Reference fields come back as an id or a populated object.
// Returns a readable name for a populated object, otherwise ''.
const refTitle = (ref: any): string => {
  if (ref && typeof ref === 'object') {
    const obj = ref as Record<string, unknown>
    const key = REF_LABEL_KEYS.find((k) => typeof obj[k] === 'string' && (obj[k] as string).trim() !== '')
    return key ? String(obj[key]) : ''
  }
  return ''
}

// Names of populated multiselect references (array, or an old single value)
const refList = (refs: any): string[] => [refs].flat().map(refTitle).filter(Boolean)

// Selected names; older movies fall back to their saved text values
const preferred = (refs: any, fallback?: string[]): string[] => {
  const names = refList(refs)
  return Array.from(new Set(names.length ? names : (fallback ?? [])))
}

// YouTube watch/short links -> embed links; other URLs (e.g. Cloudflare Stream) are used as they are
const getTrailerSrc = (movie: IMovies): string | null => {
  const url = movie.trailerUrl
  if (url) {
    if (url.includes('watch?v=')) return url.replace('watch?v=', 'embed/')
    if (url.includes('youtu.be/')) return url.replace('youtu.be/', 'www.youtube.com/embed/')
    return url
  }
  if (movie.cloudflareTrailerUid) return `https://iframe.videodelivery.net/${movie.cloudflareTrailerUid}`
  return null
}

// Stars out of 5 (half steps) from a 0-10 rating
const Stars = ({ rating }: { rating: number }) => {
  const value = Math.round(((rating || 0) / 10) * 5 * 2) / 2
  return (
    <ul className="d-flex text-warning m-0 fs-20 list-unstyled">
      {[1, 2, 3, 4, 5].map((i) => (
        <li key={i}>
          <IconifyIcon icon={value >= i ? 'bxs:star' : value >= i - 0.5 ? 'bxs:star-half' : 'bx:star'} />
        </li>
      ))}
    </ul>
  )
}

const Chips = ({ items, tone = 'primary' }: { items: string[]; tone?: 'primary' | 'info' | 'secondary' }) =>
  items.length ? (
    <div className="d-flex flex-wrap gap-1 justify-content-end">
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className={`badge rounded-pill bg-${tone}-subtle text-${tone} px-2 py-1 fw-medium`}>
          {item}
        </span>
      ))}
    </div>
  ) : (
    <span className="text-muted">—</span>
  )

type Person = { name: string; image?: string; label?: string; sub?: string }

const PersonCard = ({ person, tone }: { person: Person; tone: 'primary' | 'info' }) => (
  <Col xl={4} md={6}>
    <div className="p-3 rounded-3 border bg-light h-100">
      <div className="d-flex align-items-center gap-3">
        <div className="shrink-0">
          {person.image ? (
            <Image
              src={person.image}
              alt={person.name}
              width={64}
              height={64}
              className="rounded-circle border shadow-sm"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <div
              className={`rounded-circle ${tone === 'primary' ? 'bg-secondary' : 'bg-info'} d-flex align-items-center justify-content-center text-white`}
              style={{ width: 64, height: 64 }}>
              <span style={{ fontSize: '1.4rem' }}>{tone === 'primary' ? '👤' : '🎬'}</span>
            </div>
          )}
        </div>
        <div className="min-w-0">
          <h6 className="mb-1 fw-semibold text-dark text-truncate">{person.name || 'Unknown'}</h6>
          {person.label && <span className={`badge bg-${tone} bg-opacity-10 text-${tone} small`}>{person.label}</span>}
          {person.sub && <p className="mb-0 text-muted small mt-1">{person.sub}</p>}
        </div>
      </div>
    </div>
  </Col>
)

const InfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <ListGroup.Item className="d-flex justify-content-between align-items-start gap-3 py-2">
    <span className="text-muted shrink-0">{label}</span>
    <span className="text-end text-dark fw-medium" style={{ wordBreak: 'break-word' }}>
      {children}
    </span>
  </ListGroup.Item>
)

const SectionTitle = ({ icon, children }: { icon?: string; children: React.ReactNode }) => (
  <h5 className="text-dark fw-semibold mb-3 d-flex align-items-center gap-2">
    {icon && <span>{icon}</span>}
    {children}
  </h5>
)

const StatBox = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Col xs={6} md={3}>
    <div className="border rounded-3 bg-light p-2 px-3 h-100">
      <div className="text-muted small">{label}</div>
      <div className="fw-semibold text-dark">{value}</div>
    </div>
  </Col>
)

// ===================== Page =====================

const MoviesView = () => {
  const [activeIndex, setActiveIndex] = useState(0)
  const { id } = useParams()
  const { data: movie, isLoading, isError } = useGetMoviesByIdQuery(id as string)

  if (isLoading)
    return (
      <div className="d-flex align-items-center gap-2 text-muted">
        <Spinner size="sm" animation="border" /> Loading movie...
      </div>
    )
  if (isError) return <div className="text-danger">Failed to load movie details</div>
  if (!movie) return <div>No movie found</div>

  const status = STATUS_BADGE[movie.status]
  const categoryName = refTitle(movie.category)
  const homeSectionName = refTitle(movie.homeSection)
  const homeSectionTitleName = refTitle(movie.homeSectionTitle)
  const trailerSrc = getTrailerSrc(movie)

  // Multi-select values (Popular genres / languages), with the saved text as fallback
  const genreNames = preferred(movie.PopularGenres, movie.genres)
  const languageNames = preferred(movie.PopularLanguages, movie.languages)

  // Cast / crew: the simple admin lists first, then the detailed castCrew list as a fallback
  const castPeople: Person[] = movie.cast?.length
    ? movie.cast.map((c) => ({ name: c.name, image: c.image, label: c.type }))
    : (movie.castCrew || [])
        .filter((p) => ACTOR_ROLES.includes(p.role))
        .map((p) => ({
          name: p.name,
          image: p.profileImage,
          label: roleLabel(p.role),
          sub: p.characterName ? `as ${p.characterName}` : undefined,
        }))

  const crewPeople: Person[] = movie.crew?.length
    ? movie.crew.map((c) => ({ name: c.name, image: c.image, label: c.designation }))
    : (movie.castCrew || [])
        .filter((p) => !ACTOR_ROLES.includes(p.role))
        .map((p) => ({ name: p.name, image: p.profileImage, label: roleLabel(p.role) }))

  const images = [
    movie.posterUrl && { src: movie.posterUrl, alt: 'Horizontal image' },
    movie.backdropUrl && { src: movie.backdropUrl, alt: 'Vertical image' },
  ].filter(Boolean) as { src: string; alt: string }[]

  const reviews = movie.reviews || []
  const recentReviews = [...reviews].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 5)
  const pricing = movie.countryPricing || []
  const tags = movie.tags || []
  const awards = movie.awards || []

  return (
    <Row>
      {/* LEFT SIDE */}
      <Col lg={6}>
        {/* Images */}
        <Card>
          <CardBody>
            {images.length ? (
              <Carousel activeIndex={activeIndex} onSelect={setActiveIndex} indicators={images.length > 1} controls={images.length > 1}>
                {images.map((img) => (
                  <CarouselItem key={img.src}>
                    <div className="bg-light rounded d-flex align-items-center justify-content-center" style={{ height: 380 }}>
                      <Image
                        src={img.src}
                        alt={img.alt}
                        width={700}
                        height={380}
                        className="rounded"
                        style={{ objectFit: 'contain', width: '100%', height: '100%' }}
                      />
                    </div>
                  </CarouselItem>
                ))}
              </Carousel>
            ) : (
              <div className="text-muted p-3 bg-light rounded">No images uploaded.</div>
            )}
          </CardBody>
        </Card>

        {/* Company Details */}
        <Card className="mt-3">
          <CardBody>
            <SectionTitle icon="🏢">Company & Production</SectionTitle>
            <ListGroup variant="flush" className="border rounded-3 overflow-hidden">
              <InfoRow label="Production Companies">
                <Chips items={movie.productionCompanies || []} tone="secondary" />
              </InfoRow>
              <InfoRow label="Production Cost">{formatMoney(movie.productionCost)}</InfoRow>
              <InfoRow label="Budget">{formatMoney(movie.budget)}</InfoRow>
              <InfoRow label="Box Office">{formatMoney(movie.boxOffice)}</InfoRow>
              <InfoRow label="Country">{movie.country || '—'}</InfoRow>
              <InfoRow label="Company">{movie.company?.productionHouse || '—'}</InfoRow>
              <InfoRow label="Website">
                {movie.company?.website ? (
                  <a href={movie.company.website} target="_blank" rel="noreferrer">
                    {movie.company.website}
                  </a>
                ) : (
                  'N/A'
                )}
              </InfoRow>
              <InfoRow label="Email">{movie.company?.email || '—'}</InfoRow>
              <InfoRow label="Phone">{movie.company?.phone || '—'}</InfoRow>
              <InfoRow label="State">{movie.company?.state || '—'}</InfoRow>
              <InfoRow label="Address">{movie.company?.address || '—'}</InfoRow>
              <InfoRow label="Distributors">
                <Chips items={movie.distributors || []} tone="secondary" />
              </InfoRow>
            </ListGroup>
          </CardBody>
        </Card>

        {/* Country-wise asking price */}
        {pricing.length > 0 && (
          <Card className="mt-3">
            <CardBody>
              <SectionTitle icon="💰">Country-wise Asking Price</SectionTitle>
              <div className="table-responsive">
                <table className="table table-sm table-bordered align-middle mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th>Country</th>
                      <th>Asking Price</th>
                      <th>Negotiable</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pricing.map((p, i) => (
                      <tr key={`${p.countryCode}-${i}`}>
                        <td>{p.countryName}</td>
                        <td>
                          {p.currency} {formatMoney(p.askingPrice)}
                        </td>
                        <td>{p.negotiable ? 'Yes' : 'No'}</td>
                        <td>{p.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Trailer */}
        <Card className="mt-3">
          <CardBody>
            <SectionTitle icon="🎞️">Trailer</SectionTitle>
            {trailerSrc ? (
              <div className="ratio ratio-16x9">
                <iframe
                  src={trailerSrc}
                  title="Trailer"
                  className="rounded"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="text-muted p-3 bg-light rounded">No trailer available</div>
            )}
          </CardBody>
        </Card>

        {/* Gallery Images */}
        <Card className="mt-3">
          <CardBody>
            <SectionTitle icon="🖼️">Gallery Images</SectionTitle>
            {movie.galleryImages?.length ? (
              <div className="row g-3">
                {movie.galleryImages.map((image, index) => (
                  <div key={index} className="col-lg-3 col-sm-4 col-6">
                    <div className="rounded overflow-hidden border" style={{ width: '100%', height: 100, position: 'relative' }}>
                      <Image src={image} alt={`Gallery Image ${index + 1}`} fill style={{ objectFit: 'cover' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted p-3 bg-light rounded">No gallery images.</div>
            )}
          </CardBody>
        </Card>
      </Col>

      {/* RIGHT SIDE */}
      <Col lg={6}>
        <Card>
          <CardBody>
            {/* Header badges + edit */}
            <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
              {status && <span className={`badge ${status.className} fs-14 py-1 px-2`}>{status.label}</span>}
              <span className={`badge ${movie.isActive ? 'bg-primary' : 'bg-secondary'}`}>{movie.isActive ? 'Active' : 'Inactive'}</span>
              {movie.tradeStatus && <span className="badge bg-dark">{TRADE_STATUS_LABEL[movie.tradeStatus]}</span>}
              <div className="ms-auto d-flex gap-2">
                <Link href="/movies/movies-list" className="btn btn-sm btn-light border">
                  Back
                </Link>
                <Link href={`/movies/movies-edit/${movie._id}`} className="btn btn-sm btn-soft-info">
                  <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18 me-1" />
                  Edit
                </Link>
              </div>
            </div>

            {movie.MovieNameImg && (
              <div className="mb-2">
                <Image
                  src={movie.MovieNameImg}
                  alt={`${movie.title} logo`}
                  width={220}
                  height={80}
                  style={{ objectFit: 'contain', height: 'auto' }}
                />
              </div>
            )}

            <p className="mb-1 fs-24 text-dark fw-semibold">{movie.title}</p>
            {movie.originalTitle && <p className="text-muted mb-1">Original Title: {movie.originalTitle}</p>}
            {movie.shortDesc && <p className="text-muted fst-italic">{movie.shortDesc}</p>}

            {/* Genre + language chips */}
            {(genreNames.length > 0 || languageNames.length > 0) && (
              <div className="d-flex flex-wrap gap-2 mb-3">
                {genreNames.map((g, i) => (
                  <span key={`g-${g}-${i}`} className="badge rounded-pill bg-primary-subtle text-primary px-3 py-2 fw-medium">
                    {g}
                  </span>
                ))}
                {languageNames.map((l, i) => (
                  <span key={`l-${l}-${i}`} className="badge rounded-pill bg-info-subtle text-info px-3 py-2 fw-medium">
                    {l}
                  </span>
                ))}
              </div>
            )}

            {/* Rating */}
            <div className="d-flex gap-2 align-items-center mb-3 flex-wrap">
              <Stars rating={movie.imdbRating} />
              <p className="mb-0 fw-medium fs-18 text-dark">
                Moviemart {movie.imdbRating}
                <span className="text-muted fs-13 ms-1">
                  ({movie.totalReviews} Reviews, Avg {Number(movie.averageRating ?? 0).toFixed(1)})
                </span>
                {typeof movie.rottenTomatoesRating === 'number' && movie.rottenTomatoesRating > 0 && (
                  <span className="ms-2">| RT {movie.rottenTomatoesRating}%</span>
                )}
              </p>
            </div>

            {/* Quick stats */}
            <Row className="g-2 mb-4">
              <StatBox label="Duration" value={formatDuration(movie.duration)} />
              <StatBox label="Release Date" value={formatDate(movie.releaseDate)} />
              <StatBox label="Content Rating" value={movie.rating || '—'} />
              <StatBox label="Country" value={movie.country || '—'} />
            </Row>

            {/* Description */}
            <SectionTitle>Description</SectionTitle>
            <p className="text-muted">{movie.description || 'No description available.'}</p>

            {/* Basic Details */}
            <SectionTitle>Basic Details</SectionTitle>
            <ListGroup variant="flush" className="border rounded-3 overflow-hidden">
              <InfoRow label="Category">{categoryName || '—'}</InfoRow>
              <InfoRow label="Genres">
                <Chips items={genreNames} />
              </InfoRow>
              <InfoRow label="Languages">
                <Chips items={languageNames} tone="info" />
              </InfoRow>
              <InfoRow label="Format">
                <Chips items={(movie.formats || []).map(formatLabel)} tone="secondary" />
              </InfoRow>
              <InfoRow label="Original Language">{movie.originalLanguage || '—'}</InfoRow>
              <InfoRow label="UA Certification">{movie.uaCertification || '—'}</InfoRow>
              <InfoRow label="Home Page Section">{homeSectionName || (movie.homeSection ? 'Selected' : 'Not featured')}</InfoRow>
              <InfoRow label="Home Page Section Title">{homeSectionTitleName || (movie.homeSectionTitle ? 'Selected' : '—')}</InfoRow>
              {movie.isScheduled && (
                <>
                  <InfoRow label="Visible From">{formatDate(movie.visibleFrom, true)}</InfoRow>
                  <InfoRow label="Visible Until">{formatDate(movie.visibleUntil, true)}</InfoRow>
                  <InfoRow label="Auto-delete on expiry">{movie.autoDeleteOnExpiry ? 'Yes' : 'No'}</InfoRow>
                </>
              )}
            </ListGroup>

            {/* Director & Producer */}
            {(movie.director || movie.producer) && (
              <div className="mt-4 p-3 bg-light rounded-3 border">
                <Row className="g-2">
                  {movie.director && (
                    <Col md={6}>
                      <span className="text-muted">Director: </span>
                      <strong className="text-dark">{movie.director}</strong>
                    </Col>
                  )}
                  {movie.producer && (
                    <Col md={6}>
                      <span className="text-muted">Producer: </span>
                      <strong className="text-dark">{movie.producer}</strong>
                    </Col>
                  )}
                </Row>
              </div>
            )}

            {/* Cast Section */}
            <div className="mt-4">
              <SectionTitle icon="🎭">Cast</SectionTitle>
              {castPeople.length ? (
                <Row className="g-3">
                  {castPeople.map((person, index) => (
                    <PersonCard key={index} person={person} tone="primary" />
                  ))}
                </Row>
              ) : (
                <div className="text-muted p-3 bg-light rounded">No cast members listed.</div>
              )}
            </div>

            {/* Crew Section */}
            <div className="mt-4">
              <SectionTitle icon="🎬">Crew</SectionTitle>
              {crewPeople.length ? (
                <Row className="g-3">
                  {crewPeople.map((person, index) => (
                    <PersonCard key={index} person={person} tone="info" />
                  ))}
                </Row>
              ) : (
                <div className="text-muted p-3 bg-light rounded">No crew members listed.</div>
              )}
            </div>

            {/* Tags */}
            {tags.length > 0 && (
              <div className="mt-4">
                <SectionTitle icon="🏷️">Tags</SectionTitle>
                <div className="d-flex flex-wrap gap-2">
                  {tags.map((tag, i) => (
                    <span key={i} className="badge bg-secondary bg-opacity-25 text-dark px-3 py-2">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Awards */}
            {awards.length > 0 && (
              <div className="mt-4">
                <SectionTitle icon="🏆">Awards</SectionTitle>
                <div className="d-flex flex-wrap gap-2">
                  {awards.map((award, i) => (
                    <span key={i} className="badge bg-warning bg-opacity-25 text-dark px-3 py-2">
                      {award}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            <div className="mt-4">
              <SectionTitle icon="⭐">Reviews ({reviews.length})</SectionTitle>
              {recentReviews.length ? (
                <div className="d-flex flex-column gap-2">
                  {recentReviews.map((review, i) => (
                    <div key={`${review.userId}-${i}`} className="p-3 rounded-3 border bg-light">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <strong className="text-dark">
                          {review.userName}
                          {review.isVerified && <span className="badge bg-success ms-2">Verified</span>}
                        </strong>
                        <span className="text-warning fw-medium">{review.rating}/10</span>
                      </div>
                      <p className="mb-1 text-muted">{review.reviewText}</p>
                      <small className="text-muted">{formatDate(review.createdAt)}</small>
                    </div>
                  ))}
                  {reviews.length > recentReviews.length && (
                    <small className="text-muted">
                      Showing the latest {recentReviews.length} of {reviews.length} reviews.
                    </small>
                  )}
                </div>
              ) : (
                <div className="text-muted p-3 bg-light rounded">No reviews yet.</div>
              )}
            </div>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}

export default MoviesView
