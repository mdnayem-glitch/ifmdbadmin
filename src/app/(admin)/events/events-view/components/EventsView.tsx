/* eslint-disable react/jsx-no-comment-textnodes */
/* eslint-disable @next/next/no-img-element */
'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Card, CardBody, Carousel, CarouselItem, Col, ListGroup, Row, Spinner, Table } from 'react-bootstrap'
import { IEvents, useGetEventsByIdQuery } from '@/store/eventsApi'

const formatDate = (value?: string) => {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
}

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const refName = (ref?: string | { title?: string; name?: string } | null) => {
  if (!ref) return '-'
  if (typeof ref === 'string') return ref
  return ref.title || ref.name || '-'
}

const toEmbedUrl = (url?: string) => {
  if (!url) return ''
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  return url
}

const Row2 = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <ListGroup.Item className="d-flex justify-content-between align-items-center gap-3">
    <span className="text-muted">{label}</span>
    <span className="text-end fw-medium">{children || '-'}</span>
  </ListGroup.Item>
)

const EventsView = () => {
  const params = useParams<{ id: string }>()
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id

  const { data: event, isLoading, isError } = useGetEventsByIdQuery(id as string, { skip: !id })
  const [activeIndex, setActiveIndex] = useState(0)

  const images = useMemo(() => {
    if (!event) return []
    return [event.posterImage, event.verticalPoster, ...(event.galleryImages || [])].filter((src): src is string => !!src)
  }, [event])

  if (isLoading)
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  if (isError || !event) return <div>Event not found</div>

  const videoSrc = event.cloudflareVideoUid ? `https://iframe.videodelivery.net/${event.cloudflareVideoUid}` : toEmbedUrl(event.videoUrl)

  const loc = event.location

  return (
    <Row>
      <Col lg={6}>
        <Card>
          <CardBody>
            {images.length > 0 ? (
              <>
                <Carousel activeIndex={activeIndex} onSelect={setActiveIndex} indicators={false}>
                  {images.map((src, idx) => (
                    <CarouselItem key={idx}>
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={src}
                        alt={`${event.title} ${idx + 1}`}
                        className="img-fluid bg-light rounded w-100"
                        style={{ maxHeight: 420, objectFit: 'contain' }}
                      />
                    </CarouselItem>
                  ))}
                </Carousel>
                {images.length > 1 && (
                  <div className="d-flex gap-2 mt-3 flex-wrap">
                    {images.map((src, idx) => (
                      <img
                        key={idx}
                        src={src}
                        alt=""
                        onClick={() => setActiveIndex(idx)}
                        className={`rounded border ${idx === activeIndex ? 'border-primary border-2' : ''}`}
                        style={{ width: 64, height: 64, objectFit: 'cover', cursor: 'pointer' }}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center text-muted py-5">No images</div>
            )}
          </CardBody>
        </Card>

        {videoSrc && (
          <Card>
            <CardBody>
              <h4 className="text-dark fw-medium mb-3">Video</h4>
              <div className="ratio ratio-16x9">
                <iframe
                  src={videoSrc}
                  title="Event video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </CardBody>
          </Card>
        )}

        {event.performers?.length > 0 && (
          <Card>
            <CardBody>
              <h4 className="text-dark fw-medium mb-3">Performers</h4>
              {event.performers.map((p, i) => (
                <div key={i} className="d-flex gap-3 align-items-start mb-3">
                  {p.image ? (
                    <img src={p.image} alt={p.name} className="rounded-circle" style={{ width: 56, height: 56, objectFit: 'cover' }} />
                  ) : (
                    <div className="rounded-circle bg-light" style={{ width: 56, height: 56 }} />
                  )}
                  <div>
                    <div className="fw-medium">
                      {p.name} <span className="badge bg-light text-dark border ms-1">{p.type}</span>
                    </div>
                    {p.bio && <p className="text-muted mb-0 fs-13">{p.bio}</p>}
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        )}

        {event.organizers?.length > 0 && (
          <Card>
            <CardBody>
              <h4 className="text-dark fw-medium mb-3">Organizers</h4>
              {event.organizers.map((o, i) => (
                <div key={i} className="d-flex gap-3 align-items-center mb-3">
                  {o.logo ? (
                    <img src={o.logo} alt={o.name} className="rounded" style={{ width: 56, height: 56, objectFit: 'contain' }} />
                  ) : (
                    <div className="rounded bg-light" style={{ width: 56, height: 56 }} />
                  )}
                  <div>
                    <div className="fw-medium">{o.name}</div>
                    <div className="text-muted fs-13">{[o.email, o.phone].filter(Boolean).join(' • ')}</div>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>
        )}
      </Col>

      <Col lg={6}>
        <Card>
          <CardBody>
            <div className="d-flex gap-2 flex-wrap mb-2">
              {event.eventLanguage && <span className="badge bg-success fs-14 py-1 px-2">{event.eventLanguage}</span>}
              <span className="badge bg-primary fs-14 py-1 px-2 text-capitalize">{event.status}</span>
              <span className={`badge fs-14 py-1 px-2 ${event.isActive ? 'bg-success' : 'bg-danger'}`}>{event.isActive ? 'Active' : 'Inactive'}</span>
              {event.isGovernmentEvent && <span className="badge bg-dark fs-14 py-1 px-2">Government</span>}
            </div>

            <h3 className="text-dark fw-medium mb-3">{event.title}</h3>

            {event.shortDesc && <p className="text-muted">{event.shortDesc}</p>}

            <h4 className="text-dark fw-medium">Description :</h4>
            <p className="text-muted" style={{ whiteSpace: 'pre-line' }}>
              {event.description || '-'}
            </p>

            {event.tags?.length > 0 && (
              <div className="d-flex gap-1 flex-wrap mb-3">
                {event.tags.map((t) => (
                  <span key={t} className="badge bg-light text-dark border">
                    #{t}
                  </span>
                ))}
              </div>
            )}

            <h4 className="text-dark fw-medium mt-3">Basic Details :</h4>
            <ListGroup className="mt-3">
              <Row2 label="Event Type">{event.eventType}</Row2>
              <Row2 label="Category">{event.category}</Row2>
              <Row2 label="Start Date">{formatDate(event.startDate)}</Row2>
              <Row2 label="End Date">{formatDate(event.endDate)}</Row2>
              <Row2 label="Start Time">{event.startTime}</Row2>
              <Row2 label="End Time">{event.endTime}</Row2>
              <Row2 label="Ticket Price">{event.ticketPrice ? `₹${event.ticketPrice}` : '-'}</Row2>
              <Row2 label="Total Seats">{event.totalSeats}</Row2>
              <Row2 label="Available Seats">{event.availableSeats}</Row2>
              <Row2 label="Tickets Sold">{event.totalTicketsSold}</Row2>
              <Row2 label="Max Tickets / Person">{event.maxTicketsPerPerson}</Row2>
            </ListGroup>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h4 className="text-dark fw-medium">Location :</h4>
            <ListGroup className="mt-3">
              <Row2 label="Venue">{loc?.venueName}</Row2>
              <Row2 label="Address">{loc?.address}</Row2>
              <Row2 label="City">{loc?.city}</Row2>
              <Row2 label="State">{loc?.state}</Row2>
              <Row2 label="Postal Code">{loc?.postalCode}</Row2>
              <Row2 label="Coordinates">{loc?.latitude || loc?.longitude ? `${loc.latitude}, ${loc.longitude}` : '-'}</Row2>
            </ListGroup>
          </CardBody>
        </Card>

        {event.seatTypes?.length > 0 && (
          <Card>
            <CardBody>
              <h4 className="text-dark fw-medium mb-3">Seat Types :</h4>
              <Table responsive bordered size="sm" className="mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Total</th>
                    <th>Available</th>
                  </tr>
                </thead>
                <tbody>
                  {event.seatTypes.map((s, i) => (
                    <tr key={i}>
                      <td>{s.name}</td>
                      <td>₹{s.price}</td>
                      <td>{s.totalSeats}</td>
                      <td>{s.availableSeats}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        )}

        {(event.eventPasses?.length ?? 0) > 0 && (
          <Card>
            <CardBody>
              <h4 className="text-dark fw-medium mb-3">Event Passes :</h4>
              <Table responsive bordered size="sm" className="mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Total</th>
                    <th>Available</th>
                    <th>Max / Person</th>
                    <th>Food</th>
                    <th>Parking</th>
                  </tr>
                </thead>
                <tbody>
                  {event.eventPasses!.map((p, i) => (
                    <tr key={i}>
                      <td>
                        {p.name}
                        {p.description && <div className="text-muted fs-12">{p.description}</div>}
                      </td>
                      <td>₹{p.price}</td>
                      <td>{p.totalPasses}</td>
                      <td>{p.availablePasses}</td>
                      <td>{p.maxPassesPerPerson ?? '-'}</td>
                      <td>{p.foodIncluded ? 'Yes' : 'No'}</td>
                      <td>{p.parkingAvailable ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        )}

        <Card>
          <CardBody>
            <h4 className="text-dark fw-medium">Home Page Placement :</h4>
            <ListGroup className="mt-3">
              <Row2 label="Home Banner">{event.homeBanner ? 'Yes' : 'No'}</Row2>
              <Row2 label="Section">{refName(event.homeSection)}</Row2>
              <Row2 label="Section Title">{refName(event.homeSectionTitle)}</Row2>
              <Row2 label="Card Layout">{event.sectionType}</Row2>
              <Row2 label="Order">{event.order}</Row2>
              <Row2 label="Scheduled">{event.isScheduled ? 'Yes' : 'No'}</Row2>
              {event.isScheduled && (
                <>
                  <Row2 label="Visible From">{formatDateTime(event.visibleFrom)}</Row2>
                  <Row2 label="Visible Until">{formatDateTime(event.visibleUntil)}</Row2>
                  <Row2 label="Auto Delete On Expiry">{event.autoDeleteOnExpiry ? 'Yes' : 'No'}</Row2>
                </>
              )}
              <Row2 label="Created">{formatDateTime(event.createdAt)}</Row2>
              <Row2 label="Updated">{formatDateTime(event.updatedAt)}</Row2>
            </ListGroup>
            <div className="mt-3">
              <Link href={`/events/events-edit/${event._id}`} className="btn btn-sm btn-primary me-2">
                Edit
              </Link>
              <Link href="/events/events-list" className="btn btn-sm btn-light">
                Back
              </Link>
            </div>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}

export default EventsView
