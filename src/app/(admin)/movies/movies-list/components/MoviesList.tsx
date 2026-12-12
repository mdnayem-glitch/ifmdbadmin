'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'
import { Card, CardFooter, CardHeader, CardTitle, Col, Dropdown, Modal, Button, Row, Spinner, Toast, ToastContainer } from 'react-bootstrap'
import { useDeleteMovieMutation, useGetMoviesQuery, type IMovies, type MovieStatus, type TradeStatus } from '@/store/moviesApi'

const PAGE_LIMIT = 10
const COLUMN_COUNT = 11

const STATUS_FILTERS: { value: MovieStatus | ''; label: string }[] = [
  { value: '', label: 'All statuses' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'released', label: 'Released' },
  { value: 'in_production', label: 'In Production' },
]

const RELEASE_STATUS_LABEL: Record<MovieStatus, { label: string; className: string }> = {
  upcoming: { label: 'Upcoming', className: 'bg-info-subtle text-info' },
  released: { label: 'Released', className: 'bg-success-subtle text-success' },
  in_production: { label: 'In Production', className: 'bg-warning-subtle text-warning' },
}

const TRADE_STATUS_LABEL: Record<TradeStatus, string> = {
  get_it_now: 'Get It Now',
  sold_out: 'Sold Out',
  out_of_stock: 'Out of Stock',
  coming_soon: 'Coming Soon',
  limited_offer: 'Limited Offer',
  negotiating: 'Negotiating',
}

// Table look: borders + cell spacing (change the numbers here)
const TABLE_STYLES = `
  .movies-table {
    border: 1px solid var(--bs-border-color);
    border-collapse: separate;
    border-spacing: 0;
    border-radius: 10px;
    overflow: hidden;
  }
  .movies-table th,
  .movies-table td {
    padding: 16px 18px;
    vertical-align: middle;
    border-right: 1px solid var(--bs-border-color);
    border-bottom: 1px solid var(--bs-border-color);
  }
  .movies-table th:last-child,
  .movies-table td:last-child {
    border-right: 0;
  }
  .movies-table tbody tr:last-child td {
    border-bottom: 0;
  }
  .movies-table thead th {
    padding-top: 14px;
    padding-bottom: 14px;
    font-weight: 600;
    background: var(--bs-light-bg-subtle, #f8f9fa);
    border-bottom: 2px solid var(--bs-border-color);
  }
`

// "imax_3d" -> "IMAX 3D"
const formatLabel = (value: string) => value.replace(/_/g, ' ').toUpperCase()

// Reference fields come back as an id or a populated object
const refTitle = (ref: any): string => {
  if (ref && typeof ref === 'object') return String((ref as any).title || (ref as any).name || '')
  return ''
}

// Titles of populated multiselect references (array, or an old single value)
const refList = (refs: any): string[] => [refs].flat().map(refTitle).filter(Boolean)

// Selected titles; older movies fall back to their saved text values
const preferred = (refs: any, fallback?: string[]): string[] => {
  const titles = refList(refs)
  return Array.from(new Set(titles.length ? titles : (fallback ?? [])))
}

const Chips = ({ items, tone = 'primary' }: { items: string[]; tone?: 'primary' | 'info' }) =>
  items.length ? (
    <div className="d-flex flex-wrap gap-2" style={{ minWidth: 140, maxWidth: 220 }}>
      {items.map((item, i) => (
        <span key={`${item}-${i}`} className={`badge rounded-pill bg-${tone}-subtle text-${tone} px-2 py-1 fw-medium`}>
          {item}
        </span>
      ))}
    </div>
  ) : (
    <span className="text-muted">—</span>
  )

const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—'

// Schedule badge: only shown when a visibility schedule is set on the movie
const getScheduleState = (movie: IMovies): { label: string; className: string; title: string } | null => {
  if (!movie.isScheduled) return null
  const now = Date.now()
  const from = movie.visibleFrom ? new Date(movie.visibleFrom).getTime() : null
  const until = movie.visibleUntil ? new Date(movie.visibleUntil).getTime() : null
  const title = `Visible ${movie.visibleFrom ? `from ${formatDate(movie.visibleFrom)}` : 'immediately'}${
    movie.visibleUntil ? ` until ${formatDate(movie.visibleUntil)}` : ''
  }`

  if (until !== null && now > until) return { label: 'Expired', className: 'bg-danger-subtle text-danger', title }
  if (from !== null && now < from) return { label: 'Scheduled', className: 'bg-warning-subtle text-warning', title }
  return { label: 'Live (scheduled)', className: 'bg-success-subtle text-success', title }
}

// Page numbers to show: a window of up to 5 pages around the current page
const getPageWindow = (current: number, total: number, size = 5) => {
  const half = Math.floor(size / 2)
  let start = Math.max(1, current - half)
  const end = Math.min(total, start + size - 1)
  start = Math.max(1, end - size + 1)
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

// Checkbox that can show the "some selected" (indeterminate) state
const SelectBox = ({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean
  indeterminate?: boolean
  onChange: () => void
  label: string
}) => {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      className="form-check-input m-0"
      style={{ width: 18, height: 18, cursor: 'pointer' }}
      checked={checked}
      onChange={onChange}
      aria-label={label}
    />
  )
}

type DeleteModalState = { show: boolean; ids: string[]; title: string }
const CLOSED_MODAL: DeleteModalState = { show: false, ids: [], title: '' }

const MoviesList = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<MovieStatus | ''>('')
  const [selected, setSelected] = useState<string[]>([])
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>(CLOSED_MODAL)
  const [isDeleting, setIsDeleting] = useState(false)

  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 400)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const { data, isLoading, isError, error } = useGetMoviesQuery({
    page: currentPage,
    limit: PAGE_LIMIT,
    search: debouncedSearch || undefined,
    status: statusFilter || undefined,
  })

  const errorMessage = (error as any)?.data?.message || 'Failed to load movies'

  const currentItems: IMovies[] = data?.data ?? []
  const totalPages = Math.max(1, data?.meta?.totalPages ?? 1)
  const total = data?.meta?.total ?? 0

  const [deleteMovie] = useDeleteMovieMutation()

  // Selection helpers (selection works per page)
  const pageIds = currentItems.map((m) => m._id)
  const selectedOnPage = pageIds.filter((id) => selected.includes(id))
  const allSelected = pageIds.length > 0 && selectedOnPage.length === pageIds.length
  const someSelected = selectedOnPage.length > 0 && !allSelected

  const toggleOne = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const toggleAll = () =>
    setSelected((prev) => (allSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))))
  const clearSelection = () => setSelected([])

  // If the current page no longer exists (e.g. the last item on it was deleted), go back
  useEffect(() => {
    if (!isLoading && currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, totalPages, isLoading])

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page)
      clearSelection()
    }
  }

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
    setCurrentPage(1)
    clearSelection()
  }

  const handleStatusFilterChange = (value: MovieStatus | '') => {
    setStatusFilter(value)
    setCurrentPage(1)
    clearSelection()
  }

  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  const closeDeleteModal = () => {
    if (!isDeleting) setDeleteModal(CLOSED_MODAL)
  }

  const handleDelete = async () => {
    const ids = deleteModal.ids
    setIsDeleting(true)

    // Delete one by one; a failure on one movie does not stop the others
    const results = await Promise.allSettled(ids.map((id) => deleteMovie(id).unwrap()))
    const deletedIds = ids.filter((_, i) => results[i].status === 'fulfilled')
    const failed = ids.length - deletedIds.length

    setSelected((prev) => prev.filter((id) => !deletedIds.includes(id)))
    setIsDeleting(false)
    setDeleteModal(CLOSED_MODAL)

    if (failed === 0) {
      showMessage(ids.length === 1 ? 'Movie deleted successfully!' : `${ids.length} movies deleted successfully!`, 'success')
    } else if (deletedIds.length === 0) {
      const first = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
      showMessage((first?.reason as any)?.data?.message || 'Failed to delete movie', 'error')
    } else {
      showMessage(`${deletedIds.length} deleted, ${failed} failed`, 'error')
    }
  }

  return (
    <>
      <style>{TABLE_STYLES}</style>

      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-3 py-3 px-4 flex-nowrap">
              <CardTitle as="h4" className="mb-0 text-nowrap">
                Movies List {total > 0 && <small className="text-muted fs-6">({total})</small>}
              </CardTitle>

              <div className="d-flex align-items-center gap-2 ms-auto flex-nowrap">
                <Dropdown>
                  <Dropdown.Toggle variant="light" size="sm" className="border rounded-3 px-3 py-2 text-nowrap" style={{ minWidth: 160 }}>
                    {STATUS_FILTERS.find((s) => s.value === statusFilter)?.label}
                  </Dropdown.Toggle>

                  <Dropdown.Menu className="shadow rounded-3 p-2">
                    {STATUS_FILTERS.map((s) => (
                      <Dropdown.Item
                        as="button"
                        key={s.value}
                        active={statusFilter === s.value}
                        className="rounded-2 px-3 py-2"
                        onClick={() => handleStatusFilterChange(s.value)}>
                        {s.label}
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown>

                <input
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={handleSearchChange}
                  className="form-control form-control-sm rounded-3 px-3 py-2"
                  style={{ width: 220, minWidth: 150 }}
                />

                <Link href="/movies/movies-add" className="btn btn-sm btn-success px-3 py-2 text-nowrap">
                  + Add Movie
                </Link>
              </div>
            </CardHeader>

            {/* Table area with space around it */}
            <div className="px-4 pb-4 pt-2">
              {/* Bulk action bar */}
              {selected.length > 0 && (
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 px-3 py-2 mb-3 bg-primary-subtle border rounded-3">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-primary rounded-pill px-3 py-2">{selected.length}</span>
                    <span className="fw-medium text-dark">{selected.length === 1 ? 'movie selected' : 'movies selected'}</span>
                  </div>
                  <div className="d-flex gap-2">
                    <Button size="sm" variant="light" className="border" onClick={clearSelection}>
                      Clear selection
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        setDeleteModal({
                          show: true,
                          ids: selected,
                          title:
                            selected.length === 1
                              ? (currentItems.find((m) => m._id === selected[0])?.title ?? '1 movie')
                              : `${selected.length} movies`,
                        })
                      }>
                      <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18 me-1" />
                      Delete selected
                    </Button>
                  </div>
                </div>
              )}

              <div className="table-responsive">
                <table className="table movies-table align-middle mb-0 table-hover table-centered">
                  <thead>
                    <tr style={{ textWrap: 'nowrap' }}>
                      <th style={{ width: 52 }} className="text-center">
                        <SelectBox checked={allSelected} indeterminate={someSelected} onChange={toggleAll} label="Select all movies on this page" />
                      </th>
                      <th>Images</th>
                      <th>Title</th>
                      <th>Genres</th>
                      <th>Format</th>
                      <th>Languages</th>
                      <th>Release Date</th>
                      <th>Release Status</th>
                      <th>Trade Status</th>
                      <th>Active</th>
                      <th className="text-center">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {isLoading && (
                      <tr>
                        <td colSpan={COLUMN_COUNT} className="text-center py-5">
                          <Spinner size="sm" animation="border" className="me-2" /> Loading movies...
                        </td>
                      </tr>
                    )}
                    {isError && !isLoading && (
                      <tr>
                        <td colSpan={COLUMN_COUNT} className="text-center py-5 text-danger">
                          {errorMessage}
                        </td>
                      </tr>
                    )}
                    {!isLoading && !isError && currentItems.length === 0 && (
                      <tr>
                        <td colSpan={COLUMN_COUNT} className="text-center py-5 text-muted">
                          No movies found
                        </td>
                      </tr>
                    )}
                    {!isLoading &&
                      !isError &&
                      currentItems.map((movie) => {
                        const release = RELEASE_STATUS_LABEL[movie.status]
                        const schedule = getScheduleState(movie)
                        const categoryName = refTitle(movie.category)
                        const isSelected = selected.includes(movie._id)

                        return (
                          <tr key={movie._id} className={isSelected ? 'table-active' : ''}>
                            <td className="text-center">
                              <SelectBox checked={isSelected} onChange={() => toggleOne(movie._id)} label={`Select ${movie.title}`} />
                            </td>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                {movie.posterUrl ? (
                                  <Image
                                    src={movie.posterUrl}
                                    alt={movie.title}
                                    width={96}
                                    height={56}
                                    className="rounded border"
                                    style={{ objectFit: 'cover' }}
                                  />
                                ) : (
                                  <span className="text-muted small">No image</span>
                                )}
                                {movie.backdropUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={movie.backdropUrl}
                                    alt={`${movie.title} vertical`}
                                    width={40}
                                    height={56}
                                    className="rounded border"
                                    style={{ objectFit: 'cover' }}
                                  />
                                ) : null}
                              </div>
                            </td>
                            <td style={{ minWidth: 200 }}>
                              <div className="fw-semibold text-dark">{movie.title}</div>
                              {movie.MovieNameImg ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={movie.MovieNameImg}
                                  alt={`${movie.title} logo`}
                                  className="d-block my-1"
                                  style={{ maxHeight: 28, maxWidth: 140 }}
                                />
                              ) : null}
                              {movie.shortDesc ? (
                                <small className="text-muted d-block" style={{ maxWidth: 240 }}>
                                  {movie.shortDesc}
                                </small>
                              ) : null}
                              {categoryName ? <small className="text-muted d-block">Category: {categoryName}</small> : null}
                            </td>
                            <td>
                              <Chips items={preferred(movie.PopularGenres, movie.genres)} />
                            </td>
                            <td style={{ minWidth: 100 }}>
                              {movie.formats?.length ? movie.formats.map(formatLabel).join(', ') : <span className="text-muted">—</span>}
                            </td>
                            <td>
                              <Chips items={preferred(movie.PopularLanguages, movie.languages)} tone="info" />
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{formatDate(movie.releaseDate)}</td>
                            <td>{release ? <span className={`badge ${release.className}`}>{release.label}</span> : '—'}</td>
                            <td style={{ whiteSpace: 'nowrap' }}>{movie.tradeStatus ? TRADE_STATUS_LABEL[movie.tradeStatus] : '—'}</td>
                            <td>
                              <span className={movie.isActive ? 'fw-medium text-success' : 'fw-medium text-danger'}>
                                {movie.isActive ? 'Active' : 'Inactive'}
                              </span>
                              {schedule ? (
                                <div className="mt-1">
                                  <span className={`badge ${schedule.className}`} title={schedule.title}>
                                    {schedule.label}
                                  </span>
                                </div>
                              ) : null}
                            </td>
                            <td>
                              <div className="d-flex gap-2 justify-content-center">
                                <Link href={`/movies/${movie._id}`} className="btn btn-light btn-sm" title="View">
                                  <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                                </Link>
                                <Link href={`/movies/movies-edit/${movie._id}`} className="btn btn-soft-info btn-sm" title="Edit">
                                  <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                                </Link>
                                <button
                                  type="button"
                                  className="btn btn-soft-danger btn-sm"
                                  title="Delete"
                                  onClick={() => setDeleteModal({ show: true, ids: [movie._id], title: movie.title })}>
                                  <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            <CardFooter className="border-top d-flex justify-content-between align-items-center flex-wrap gap-2 px-4 py-3">
              <small className="text-muted">
                Page {currentPage} of {totalPages}
              </small>
              <nav aria-label="Page navigation">
                <ul className="pagination justify-content-end mb-0">
                  <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(currentPage - 1)}>
                      Previous
                    </button>
                  </li>

                  {getPageWindow(currentPage, totalPages).map((page) => (
                    <li key={page} className={`page-item ${currentPage === page ? 'active' : ''}`}>
                      <button className="page-link" onClick={() => handlePageChange(page)}>
                        {page}
                      </button>
                    </li>
                  ))}

                  <li className={`page-item ${currentPage >= totalPages ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(currentPage + 1)}>
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </CardFooter>
          </Card>
        </Col>
      </Row>

      {/* Toast Notification */}
      <ToastContainer position="top-end" className="p-3" style={{ position: 'fixed', zIndex: 9999 }}>
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3500} autohide bg={toastVariant === 'success' ? 'success' : 'danger'}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>

      {/* Delete Confirmation Modal (single + bulk) */}
      <Modal show={deleteModal.show} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton={!isDeleting}>
          <Modal.Title>{deleteModal.ids.length > 1 ? 'Delete selected movies' : 'Confirm Delete'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Are you sure you want to permanently delete <strong>{deleteModal.title}</strong>? This action cannot be undone.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeDeleteModal} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? <Spinner size="sm" className="me-1" /> : null}
            {deleteModal.ids.length > 1 ? `Delete ${deleteModal.ids.length} movies` : 'Delete'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default MoviesList
