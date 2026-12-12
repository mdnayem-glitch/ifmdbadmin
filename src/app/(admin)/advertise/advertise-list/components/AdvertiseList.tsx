'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useDeleteAdvertiseMutation, useGetAdvertiseQuery } from '@/store/advertiseApi'
import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { Card, CardFooter, CardHeader, CardTitle, Col, Row, Toast, ToastContainer } from 'react-bootstrap'

const ITEMS_PER_PAGE = 5

type ToastState = { show: boolean; message: string; variant: 'success' | 'danger' }

const AdvertiseList = () => {
  const [currentPage, setCurrentPage] = useState(1)
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' })

  const { data: advertiseList = [], isLoading, isError } = useGetAdvertiseQuery()
  const [deleteAdvertise] = useDeleteAdvertiseMutation()

  const showMessage = (message: string, variant: ToastState['variant']) => setToast({ show: true, message, variant })

  /* delete */
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this Advertise?')) return
    try {
      await deleteAdvertise(id).unwrap()
      showMessage('Advertise deleted successfully!', 'success')
    } catch (error: any) {
      showMessage(error?.data?.message || 'Failed to delete Advertise', 'danger')
    }
  }

  /* pagination (page is clamped so deleting the last item on a page doesn't leave an empty page) */
  const totalPages = Math.ceil(advertiseList.length / ITEMS_PER_PAGE) || 1
  const page = Math.min(currentPage, totalPages)

  const currentItems = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE
    return advertiseList.slice(start, start + ITEMS_PER_PAGE)
  }, [advertiseList, page])

  const handlePageChange = (next: number) => {
    if (next >= 1 && next <= totalPages) setCurrentPage(next)
  }

  const renderBody = () => {
    if (isLoading) {
      return (
        <tr>
          <td colSpan={8} className="text-center py-4">
            Loading...
          </td>
        </tr>
      )
    }
    if (isError) {
      return (
        <tr>
          <td colSpan={8} className="text-center text-danger py-4">
            Failed to load advertise list.
          </td>
        </tr>
      )
    }
    if (currentItems.length === 0) {
      return (
        <tr>
          <td colSpan={8} className="text-center">
            No advertise found
          </td>
        </tr>
      )
    }

    return currentItems.map((item, i) => (
      <tr key={item._id}>
        <td>{(page - 1) * ITEMS_PER_PAGE + i + 1}</td>
        <td>
          <div className="rounded bg-light avatar-md d-flex align-items-center justify-content-center">
            <Image width={50} height={50} src={item.image} alt={item.title || 'advertise'} className="avatar-md" />
          </div>
        </td>
        <td>{item.title || <span className="text-muted">—</span>}</td>
        <td>{item.subtitle || <span className="text-muted">—</span>}</td>
        <td>{item.badge ? <span className="badge bg-primary">{item.badge}</span> : <span className="text-muted">—</span>}</td>
        <td>{item.btntext || <span className="text-muted">—</span>}</td>
        <td>
          {item.link ? (
            <a href={item.link} target="_blank" rel="noopener noreferrer" className="d-inline-block text-truncate" style={{ maxWidth: 180 }}>
              {item.link}
            </a>
          ) : (
            <span className="text-muted">—</span>
          )}
        </td>
        <td>
          <span className={`badge badge-soft-${item.status === 'active' ? 'success' : 'danger'}`}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </span>
        </td>
        <td>
          <div className="d-flex gap-2">
            <Link href={`/advertise/advertise-edit/${item._id}`} className="btn btn-soft-info btn-sm">
              <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
            </Link>
            <button className="btn btn-soft-danger btn-sm" onClick={() => handleDelete(item._id)}>
              <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
            </button>
          </div>
        </td>
      </tr>
    ))
  }

  return (
    <>
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-1">
              <CardTitle as={'h4'} className="grow">
                All Advertise List
              </CardTitle>
              <Link href="/advertise/advertise-add" className="btn btn-sm btn-success">
                + Add Advertise
              </Link>
            </CardHeader>

            <div className="table-responsive">
              <table className="table align-middle mb-0 table-hover table-centered table-bordered">
                <thead className="bg-light-subtle">
                  <tr>
                    <th style={{ width: 60 }}>#</th>
                    <th>Image</th>
                    <th>Title</th>
                    <th>Subtitle</th>
                    <th>Badge</th>
                    <th>Button Text</th>
                    <th>Link</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>{renderBody()}</tbody>
              </table>
            </div>

            <CardFooter className="border-top">
              <nav>
                <ul className="pagination justify-content-end mb-0">
                  <li className={`page-item ${page === 1 ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(page - 1)}>
                      Previous
                    </button>
                  </li>

                  {Array.from({ length: totalPages }, (_, index) => (
                    <li key={index + 1} className={`page-item ${page === index + 1 ? 'active' : ''}`}>
                      <button className="page-link" onClick={() => handlePageChange(index + 1)}>
                        {index + 1}
                      </button>
                    </li>
                  ))}

                  <li className={`page-item ${page === totalPages ? 'disabled' : ''}`}>
                    <button className="page-link" onClick={() => handlePageChange(page + 1)}>
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </CardFooter>
          </Card>
        </Col>
      </Row>

      <ToastContainer position="top-end" className="p-3" style={{ position: 'fixed', zIndex: 9999 }}>
        <Toast onClose={() => setToast((t) => ({ ...t, show: false }))} show={toast.show} delay={3000} autohide bg={toast.variant}>
          <Toast.Body className="text-white">{toast.message}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default AdvertiseList
