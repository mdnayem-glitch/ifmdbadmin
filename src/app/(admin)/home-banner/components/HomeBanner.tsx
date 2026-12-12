'use client'

import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { Button, Card, CardBody, CardFooter, CardHeader, CardTitle, Col, Modal, Row, Spinner, Toast, ToastContainer } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useDeleteHomeBannerMutation, useGetHomeBannerQuery, BANNER_TYPE_LABELS, IHomeBanner } from '@/store/homeBannerApi'

const PER_PAGE = 5

const HomeBanner = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [deleteIds, setDeleteIds] = useState<string[]>([])
  const [showModal, setShowModal] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toast, setToast] = useState({ show: false, msg: '', bg: 'success' })

  const { data = [], isLoading, isError } = useGetHomeBannerQuery()
  const [deleteBanner] = useDeleteHomeBannerMutation()

  if (isLoading)
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  if (isError) return <p className="text-danger">Error loading banners...</p>

  const filtered = data.filter((b) => (b.movieName ?? '').toLowerCase().includes(search.toLowerCase()))
  const totalPages = Math.ceil(filtered.length / PER_PAGE) || 1
  const page = Math.min(currentPage, totalPages)
  const items = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  // Selection
  const pageIds = items.map((b) => b._id)
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id))
  const somePageSelected = pageIds.some((id) => selectedIds.includes(id))

  const toggleOne = (id: string) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const togglePage = () =>
    setSelectedIds((prev) => (allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))))

  // Delete
  const openDeleteModal = (ids: string[]) => {
    setDeleteIds(ids)
    setShowModal(true)
  }

  const closeDeleteModal = () => {
    if (!isDeleting) setShowModal(false)
  }

  const confirmDelete = async () => {
    setIsDeleting(true)
    const results = await Promise.allSettled(deleteIds.map((id) => deleteBanner(id).unwrap()))
    const deleted = deleteIds.filter((_, i) => results[i].status === 'fulfilled')
    const failed = deleteIds.length - deleted.length

    // Failed ones stay selected so they can be retried
    setSelectedIds((prev) => prev.filter((id) => !deleted.includes(id)))
    setIsDeleting(false)
    setShowModal(false)
    setToast({
      show: true,
      msg: failed ? `${deleted.length} deleted, ${failed} failed` : `${deleted.length} banner(s) deleted successfully!`,
      bg: failed ? 'danger' : 'success',
    })
  }

  const singleName = deleteIds.length === 1 ? data.find((b: IHomeBanner) => b._id === deleteIds[0])?.movieName || 'this banner' : ''

  return (
    <>
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <CardTitle as="h4" className="mb-0">
                Home Banners
              </CardTitle>
              <Link href="/home-banner/home-banner-add" className="btn btn-sm btn-success">
                + Add Banner
              </Link>
            </CardHeader>

            <CardBody>
              {/* Toolbar */}
              <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
                {selectedIds.length > 0 && (
                  <>
                    <span className="fw-semibold">{selectedIds.length} selected</span>
                    <Button size="sm" variant="danger" onClick={() => openDeleteModal(selectedIds)}>
                      <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle me-1" />
                      Delete Selected
                    </Button>
                    {selectedIds.length < filtered.length && (
                      <Button size="sm" variant="link" onClick={() => setSelectedIds(filtered.map((b) => b._id))}>
                        Select all {filtered.length}
                      </Button>
                    )}
                    <Button size="sm" variant="light" onClick={() => setSelectedIds([])}>
                      Clear
                    </Button>
                  </>
                )}
                <input
                  className="form-control form-control-sm ms-auto"
                  style={{ maxWidth: 220 }}
                  placeholder="Search movie..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([]) // avoids deleting rows hidden by the search
                  }}
                />
              </div>

              {/* Table */}
              <div className="table-responsive">
                <table className="table align-middle mb-0 table-hover table-bordered">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th style={{ width: 40 }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          aria-label="Select all on this page"
                          checked={allPageSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = somePageSelected && !allPageSelected
                          }}
                          onChange={togglePage}
                        />
                      </th>
                      {['Banner', 'Name Image', 'Movie', 'Details', 'Page', 'Platform', 'Order', 'Status', 'Action'].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((b) => (
                      <tr key={b._id} className={selectedIds.includes(b._id) ? 'table-active' : ''}>
                        <td>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            aria-label={`Select ${b.movieName}`}
                            checked={selectedIds.includes(b._id)}
                            onChange={() => toggleOne(b._id)}
                          />
                        </td>
                        <td>
                          {b.MovieBanner && (
                            <Image
                              src={b.MovieBanner}
                              alt={b.movieName || 'banner'}
                              width={100}
                              height={50}
                              unoptimized
                              className="rounded"
                              style={{ objectFit: 'cover' }}
                            />
                          )}
                        </td>
                        <td>
                          {b.movieNameImg && (
                            <Image src={b.movieNameImg} alt="" width={80} height={40} unoptimized style={{ objectFit: 'contain' }} />
                          )}
                        </td>
                        <td>
                          <div className="fw-semibold">{b.movieName}</div>
                          <small className="text-muted">{b.tags}</small>
                        </td>
                        <td>
                          <small>{[b.releaseYr, b.duration, b.Language, b.certidied].filter(Boolean).join(' • ')}</small>
                        </td>
                        <td>
                          <span className="badge bg-primary">{BANNER_TYPE_LABELS[b.bannerType] ?? b.bannerType}</span>
                        </td>
                        <td className="text-capitalize">{b.platform}</td>
                        <td>{b.order}</td>
                        <td>
                          <span className={`badge ${b.isActive ? 'bg-success' : 'bg-danger'}`}>{b.isActive ? 'Active' : 'Inactive'}</span>
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            <Link href={`/home-banner/home-banner-edit/${b._id}`} className="btn btn-soft-info btn-sm">
                              <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                            </Link>
                            <button
                              type="button"
                              className="btn btn-soft-danger btn-sm"
                              aria-label="Delete banner"
                              onClick={() => openDeleteModal([b._id])}>
                              <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {items.length === 0 && (
                      <tr>
                        <td colSpan={10} className="text-center">
                          No Banner found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardBody>

            <CardFooter className="border-top">
              <ul className="pagination justify-content-end mb-0">
                <li className={`page-item ${page === 1 ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setCurrentPage(page - 1)}>
                    Previous
                  </button>
                </li>
                {Array.from({ length: totalPages }, (_, i) => (
                  <li key={i} className={`page-item ${page === i + 1 ? 'active' : ''}`}>
                    <button className="page-link" onClick={() => setCurrentPage(i + 1)}>
                      {i + 1}
                    </button>
                  </li>
                ))}
                <li className={`page-item ${page === totalPages ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setCurrentPage(page + 1)}>
                    Next
                  </button>
                </li>
              </ul>
            </CardFooter>
          </Card>
        </Col>
      </Row>

      {/* Delete modal (single and bulk) */}
      <Modal show={showModal} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton>
          <Modal.Title as="h5">{deleteIds.length > 1 ? 'Delete Banners' : 'Delete Banner'}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center">
          <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="text-danger mb-3" style={{ fontSize: 48 }} />
          <p className="mb-0">
            Are you sure you want to delete <strong>{deleteIds.length > 1 ? `${deleteIds.length} banners` : singleName}</strong>?
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={closeDeleteModal} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={isDeleting}>
            {isDeleting ? (
              <>
                <Spinner size="sm" className="me-1" /> Deleting...
              </>
            ) : (
              'Delete'
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Toast */}
      <ToastContainer position="top-end" className="p-3 position-fixed" style={{ zIndex: 9999 }}>
        <Toast show={toast.show} onClose={() => setToast((t) => ({ ...t, show: false }))} delay={3000} autohide bg={toast.bg}>
          <Toast.Body className="text-white">{toast.msg}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default HomeBanner
