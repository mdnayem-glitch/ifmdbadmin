/* eslint-disable @next/next/no-img-element */
'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { IEnquiry, useDeleteEnquiryMutation, useDeleteManyEnquiriesMutation, useGetEnquiryQuery } from '@/store/enquiryApi'
import { useGetMoviesByIdQuery } from '@/store/moviesApi'
import React, { useMemo, useState } from 'react'
import { Card, CardBody, CardFooter, CardHeader, CardTitle, Modal, Toast, ToastContainer } from 'react-bootstrap'

// movie populate ho ya sirf id string ho, dono case mein id nikaalo
const getMovieId = (movie: IEnquiry['movie']): string | null => {
  if (!movie) return null
  return typeof movie === 'string' ? movie : movie._id || null
}

// Delete modal ka target: single enquiry ya bulk
type DeleteTarget = { type: 'single'; id: string } | { type: 'bulk' } | null

// ✅ Movie id se movie details fetch karke image + name dikhata hai
const MovieCell = ({ movie }: { movie: IEnquiry['movie'] }) => {
  const movieId = getMovieId(movie)
  const { data: res, isLoading, isError } = useGetMoviesByIdQuery(movieId as string, { skip: !movieId })

  if (!movieId) return <span className="text-muted">—</span>
  if (isLoading) return <span className="text-muted">Loading...</span>

  // Response shape ({ data: movie } ya direct movie) dono handle
  const m: any = (res as any)?.data ?? res
  if (isError || !m) return <span className="text-muted">Movie not found</span>

  const name: string = m.name ?? m.title ?? '—'
  const img: string = m.img ?? m.image ?? m.poster ?? m.banner ?? ''

  return (
    <div className="d-flex align-items-center gap-2">
      {img && <img src={img} alt={name} width={40} height={56} className="rounded" style={{ objectFit: 'cover' }} />}
      <span className="fw-medium">{name}</span>
    </div>
  )
}

const EnquiryList = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // ✅ Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)

  // ✅ Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success')
  const [showToast, setShowToast] = useState(false)

  const { data = [], isLoading, isError } = useGetEnquiryQuery()
  const [deleteEnquiry, { isLoading: isDeleteLoading }] = useDeleteEnquiryMutation()
  const [deleteManyEnquiries, { isLoading: isBulkDeleting }] = useDeleteManyEnquiriesMutation()

  // ✅ Search filter
  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((item) => [item.name, item.email, item.phone, item.purpose, item.message].some((v) => v?.toLowerCase().includes(q)))
  }, [data, search])

  if (isLoading) return <p>Loading enquiries...</p>
  if (isError) return <p>Error loading enquiries...</p>

  // ✅ Toast trigger
  const showMessage = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  // ✅ Modal helpers
  const isDeleting = isDeleteLoading || isBulkDeleting
  const closeDeleteModal = () => {
    if (!isDeleting) setDeleteTarget(null)
  }

  // ✅ Modal se confirm hone par delete (single ya bulk)
  const confirmDelete = async () => {
    if (!deleteTarget) return

    if (deleteTarget.type === 'single') {
      const id = deleteTarget.id
      try {
        await deleteEnquiry(id).unwrap()
        setSelectedIds((prev) => prev.filter((x) => x !== id))
        showMessage('Enquiry deleted successfully!', 'success')
      } catch (error: any) {
        console.error('Delete failed:', error)
        showMessage(error?.data?.message || 'Failed to delete enquiry', 'error')
      }
    } else {
      try {
        const res = await deleteManyEnquiries(selectedIds).unwrap()
        const count = res?.deletedCount ?? selectedIds.length
        setSelectedIds([])
        showMessage(`${count} enquiries deleted successfully!`, 'success')
      } catch (error: any) {
        console.error('Bulk delete failed:', error)
        showMessage(error?.data?.message || 'Failed to delete selected enquiries', 'error')
      }
    }

    setDeleteTarget(null)
  }

  // ✅ Pagination (filtered data par)
  const itemsPerPage = 5
  const totalPages = Math.ceil(filteredData.length / itemsPerPage) || 1
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * itemsPerPage
  const currentItems = filteredData.slice(startIndex, startIndex + itemsPerPage)

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) setCurrentPage(page)
  }

  // ✅ Selection helpers
  const allPageSelected = currentItems.length > 0 && currentItems.every((i) => selectedIds.includes(i._id))

  const toggleSelectAllPage = () => {
    const pageIds = currentItems.map((i) => i._id)
    setSelectedIds((prev) => (allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))))
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setCurrentPage(1)
  }

  // Modal ka text
  const isBulkModal = deleteTarget?.type === 'bulk'
  const modalTitle = isBulkModal ? 'Delete selected enquiries?' : 'Delete this enquiry?'
  const modalText = isBulkModal
    ? `You are about to delete ${selectedIds.length} selected ${selectedIds.length === 1 ? 'enquiry' : 'enquiries'}. This action cannot be undone.`
    : 'This enquiry will be permanently removed. This action cannot be undone.'

  return (
    <>
      <Card>
        <CardHeader className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <CardTitle as={'h4'} className="grow mb-0">
            All Enquiries List
          </CardTitle>

          <div className="d-flex align-items-center gap-2">
            {selectedIds.length > 0 && (
              <button type="button" className="btn btn-danger btn-sm" disabled={isDeleting} onClick={() => setDeleteTarget({ type: 'bulk' })}>
                <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-16 me-1" />
                {`Delete Selected (${selectedIds.length})`}
              </button>
            )}
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ minWidth: 240 }}
              placeholder="Search name, email, phone..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardBody>
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-bordered">
              <thead className="bg-light-subtle">
                <tr>
                  <th style={{ width: 40 }}>
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      disabled={currentItems.length === 0}
                    />
                  </th>
                  <th style={{ textWrap: 'nowrap' }}>Movie</th>
                  <th style={{ textWrap: 'nowrap' }}>Name</th>
                  <th style={{ textWrap: 'nowrap' }}>Email</th>
                  <th style={{ textWrap: 'nowrap' }}>Phone</th>
                  <th style={{ textWrap: 'nowrap' }}>Purpose</th>
                  <th style={{ textWrap: 'nowrap' }}>Message</th>
                  <th style={{ textWrap: 'nowrap' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {currentItems.length > 0 ? (
                  currentItems.map((item) => (
                    <tr key={item._id} className={selectedIds.includes(item._id) ? 'table-active' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(item._id)}
                          onChange={() => toggleSelect(item._id)}
                        />
                      </td>
                      <td style={{ textWrap: 'nowrap' }}>
                        <MovieCell movie={item.movie} />
                      </td>
                      <td style={{ textWrap: 'nowrap' }}>{item.name}</td>
                      <td style={{ textWrap: 'nowrap' }}>{item.email}</td>
                      <td style={{ textWrap: 'nowrap' }}>{item.phone}</td>
                      <td>{item.purpose}</td>
                      <td>{item.message}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-soft-danger btn-sm"
                          disabled={isDeleting}
                          onClick={() => setDeleteTarget({ type: 'single', id: item._id })}>
                          <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center">
                      {search ? 'No matching enquiries found' : 'No enquiries found'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardBody>

        {/* ✅ Pagination */}
        <CardFooter className="border-top">
          <nav>
            <ul className="pagination justify-content-end mb-0">
              <li className={`page-item ${safePage === 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => handlePageChange(safePage - 1)}>
                  Previous
                </button>
              </li>

              {Array.from({ length: totalPages }, (_, index) => (
                <li key={index + 1} className={`page-item ${safePage === index + 1 ? 'active' : ''}`}>
                  <button className="page-link" onClick={() => handlePageChange(index + 1)}>
                    {index + 1}
                  </button>
                </li>
              ))}

              <li className={`page-item ${safePage === totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => handlePageChange(safePage + 1)}>
                  Next
                </button>
              </li>
            </ul>
          </nav>
        </CardFooter>
      </Card>

      {/* ✅ Delete Confirmation Modal (center) */}
      <Modal show={deleteTarget !== null} onHide={closeDeleteModal} centered backdrop={isDeleting ? 'static' : true} keyboard={!isDeleting} size="sm">
        <Modal.Body className="text-center p-4">
          <div
            className="d-inline-flex align-items-center justify-content-center rounded-circle bg-danger-subtle text-danger mb-3"
            style={{ width: 72, height: 72 }}>
            <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" style={{ fontSize: 34 }} />
          </div>

          <h5 className="fw-bold mb-2">{modalTitle}</h5>
          <p className="text-muted mb-4">{modalText}</p>

          <div className="d-flex gap-2 justify-content-center">
            <button type="button" className="btn btn-light px-4" onClick={closeDeleteModal} disabled={isDeleting}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger px-4" onClick={confirmDelete} disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                  Deleting...
                </>
              ) : (
                'Yes, Delete'
              )}
            </button>
          </div>
        </Modal.Body>
      </Modal>

      {/* ✅ Toast Notification */}
      <ToastContainer position="top-end" className="p-3">
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3000} autohide bg={toastVariant === 'success' ? 'success' : 'danger'}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default EnquiryList
