'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'
import { Card, CardFooter, CardHeader, CardTitle, Col, Modal, Button, Spinner, Row, Toast, ToastContainer } from 'react-bootstrap'
import { IEvents, useDeleteEventsMutation, useGetEventsQuery } from '@/store/eventsApi'

const ITEMS_PER_PAGE = 10

const formatDate = (value?: string) => {
  if (!value) return '-'
  const d = new Date(value)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

const statusClass = (status: string) => {
  switch (status) {
    case 'upcoming':
      return 'bg-primary'
    case 'ongoing':
      return 'bg-info'
    case 'completed':
      return 'bg-secondary'
    case 'cancelled':
      return 'bg-danger'
    default:
      return 'bg-warning'
  }
}

const sectionName = (ref: IEvents['homeSection']) => {
  if (!ref) return ''
  if (typeof ref === 'string') return ''
  return ref.title || ref.name || ''
}

const EventsList = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [deleteModal, setDeleteModal] = useState({ show: false, id: '', title: '' })

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)

  const { data: eventsData = [], isLoading, isError } = useGetEventsQuery()
  const [deleteEvents, { isLoading: isDeleting }] = useDeleteEventsMutation()

  console.log('eventsData', eventsData)

  const filteredEvents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return eventsData
    return eventsData.filter((event) =>
      [event.title, event.category, event.location?.venueName, event.location?.city, event.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [eventsData, searchTerm])

  const totalPages = Math.ceil(filteredEvents.length / ITEMS_PER_PAGE) || 1
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE
  const currentItems = filteredEvents.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  if (isLoading) return <div>Loading...</div>
  if (isError) return <div>Error loading events</div>

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page)
  }

  const getPageNumbers = (): (number | '...')[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1)
    if (safePage <= 4) return [1, 2, 3, 4, 5, '...', totalPages]
    if (safePage >= totalPages - 3) return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
    return [1, '...', safePage - 1, safePage, safePage + 1, '...', totalPages]
  }

  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  const allOnPageSelected = currentItems.length > 0 && currentItems.every((e) => selected.includes(e._id))

  const toggleAll = () => {
    const ids = currentItems.map((e) => e._id)
    setSelected((prev) => (allOnPageSelected ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids]))))
  }

  const toggleOne = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const handleDelete = async () => {
    try {
      await deleteEvents(deleteModal.id).unwrap()
      setSelected((prev) => prev.filter((id) => id !== deleteModal.id))
      setDeleteModal({ show: false, id: '', title: '' })
      showMessage('Event deleted successfully!', 'success')
    } catch (error: any) {
      console.error('Delete failed:', error)
      showMessage(error?.data?.message || 'Failed to delete event', 'error')
    }
  }

  const th = { textWrap: 'nowrap' } as const

  return (
    <>
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <CardTitle as="h4" className="mb-0">
                Events List
              </CardTitle>

              <div className="d-flex align-items-center gap-2 ms-auto">
                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value)
                    setCurrentPage(1)
                  }}
                  className="form-control form-control-sm"
                  style={{ maxWidth: 200 }}
                />
              </div>

              <Link href="/events/events-add" className="btn btn-sm btn-success">
                + Add Events
              </Link>
            </CardHeader>

            <div className="table-responsive">
              <table className="table align-middle mb-0 table-hover table-centered table-bordered">
                <thead className="bg-light-subtle">
                  <tr style={th}>
                    <th style={{ width: 20 }}>
                      <div className="form-check">
                        <input type="checkbox" className="form-check-input" checked={allOnPageSelected} onChange={toggleAll} />
                      </div>
                    </th>
                    <th style={th}>Poster</th>
                    <th style={th}>Event Name</th>
                    <th style={th}>Category</th>
                    <th style={th}>Venue</th>
                    <th style={th}>Start Date</th>
                    <th style={th}>End Date</th>
                    <th style={th}>Price</th>
                    <th style={th}>Seats</th>
                    <th style={th}>Event Status</th>
                    <th style={th}>Active</th>
                    <th style={th}>Home</th>
                    <th style={th}>Scheduled</th>
                    <th style={th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {currentItems.map((event) => {
                    const section = sectionName(event.homeSection)
                    return (
                      <tr key={event._id}>
                        <td>
                          <div className="form-check">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              checked={selected.includes(event._id)}
                              onChange={() => toggleOne(event._id)}
                            />
                          </div>
                        </td>
                        <td>
                          <div
                            className="rounded bg-light d-flex align-items-center justify-content-center overflow-hidden"
                            style={{ width: 60, height: 60, flexShrink: 0 }}>
                            {event.posterImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={event.posterImage}
                                alt={event.title}
                                width={60}
                                height={60}
                                className="rounded"
                                style={{ objectFit: 'cover', width: 60, height: 60 }}
                                onError={(e) => {
                                  const img = e.target as HTMLImageElement
                                  img.onerror = null
                                  img.style.display = 'none'
                                  const parent = img.parentElement
                                  if (parent && !parent.querySelector('.no-img-label')) {
                                    const label = document.createElement('span')
                                    label.className = 'no-img-label text-muted'
                                    label.style.fontSize = '10px'
                                    label.textContent = 'No Image'
                                    parent.appendChild(label)
                                  }
                                }}
                              />
                            ) : (
                              <span className="text-muted" style={{ fontSize: 10 }}>
                                No Image
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          {event.title}
                          {event.isGovernmentEvent && <span className="badge bg-dark ms-1">Govt</span>}
                        </td>
                        <td>{event.category || '-'}</td>
                        <td style={th}>{[event.location?.venueName, event.location?.city].filter(Boolean).join(', ') || '-'}</td>
                        <td style={th}>{formatDate(event.startDate)}</td>
                        <td style={th}>{formatDate(event.endDate)}</td>
                        <td style={th}>{event.ticketPrice ? `₹${event.ticketPrice}` : '-'}</td>
                        <td style={th}>
                          {event.availableSeats ?? 0} / {event.totalSeats ?? 0}
                        </td>
                        <td>
                          <span className={`badge ${statusClass(event.status)}`}>{event.status}</span>
                        </td>
                        <td>
                          <span className={`badge ${event.isActive ? 'bg-success' : 'bg-danger'}`}>{event.isActive ? 'Active' : 'Inactive'}</span>
                        </td>
                        <td style={th}>
                          {event.homeBanner && <span className="badge bg-primary me-1">Banner</span>}
                          {section && <span className="badge bg-light text-dark border">{section}</span>}
                          {!event.homeBanner && !section && '-'}
                        </td>
                        <td>
                          <span className={`badge ${event.isScheduled ? 'bg-warning text-dark' : 'bg-light text-dark border'}`}>
                            {event.isScheduled ? 'Scheduled' : 'No'}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            <Link href={`/events/${event._id}`} className="btn btn-light btn-sm">
                              <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                            </Link>
                            <Link href={`/events/events-edit/${event._id}`} className="btn btn-soft-info btn-sm">
                              <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                            </Link>
                            <button
                              className="btn btn-soft-danger btn-sm"
                              onClick={() => setDeleteModal({ show: true, id: event._id, title: event.title })}>
                              <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}

                  {currentItems.length === 0 && (
                    <tr>
                      <td colSpan={14} className="text-center">
                        No events found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <CardFooter className="border-top">
              <nav aria-label="Page navigation">
                <ul className="pagination justify-content-end mb-0">
                  <li className={`page-item ${safePage === 1 ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(safePage - 1)}>
                      Previous
                    </button>
                  </li>

                  {getPageNumbers().map((page, index) =>
                    page === '...' ? (
                      <li key={`ellipsis-${index}`} className="page-item disabled">
                        <span className="page-link">...</span>
                      </li>
                    ) : (
                      <li key={page} className={`page-item ${safePage === page ? 'active' : ''}`}>
                        <button className="page-link" onClick={() => handlePageChange(page)}>
                          {page}
                        </button>
                      </li>
                    ),
                  )}

                  <li className={`page-item ${safePage === totalPages ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(safePage + 1)}>
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </CardFooter>
          </Card>
        </Col>
      </Row>

      <ToastContainer position="top-end" className="p-3">
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3000} autohide bg={toastVariant === 'success' ? 'success' : 'danger'}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>

      <Modal show={deleteModal.show} onHide={() => setDeleteModal({ show: false, id: '', title: '' })} centered>
        <Modal.Header closeButton>
          <Modal.Title>Confirm Delete</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Are you sure you want to permanently delete <strong>{deleteModal.title}</strong>? This action cannot be undone.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setDeleteModal({ show: false, id: '', title: '' })}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? <Spinner size="sm" className="me-1" /> : null}
            Delete
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default EventsList
