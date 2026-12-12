'use client'

import { IFeedback, useDeleteFeedbackMutation, useGetFeedbackQuery } from '@/store/feedbackApi'
import React, { useState } from 'react'
import { Alert, Badge, Button, Card, Col, Form, Modal, Pagination, Row, Spinner, Table, Toast, ToastContainer } from 'react-bootstrap'

const LIMIT = 10

type ToastState = { show: boolean; message: string; variant: 'success' | 'danger' }

const Stars = ({ value }: { value: number }) => (
  <span aria-label={`${value} out of 5`} style={{ whiteSpace: 'nowrap' }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} style={{ color: n <= value ? '#F0983E' : '#c9c9c9', fontSize: 18 }}>
        ★
      </span>
    ))}
  </span>
)

const Page = () => {
  const [page, setPage] = useState(1)
  const [rating, setRating] = useState<number | ''>('')
  const [deleteTarget, setDeleteTarget] = useState<IFeedback | null>(null)
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' })

  const { data, isLoading, isFetching, isError } = useGetFeedbackQuery({
    page,
    limit: LIMIT,
    ...(rating !== '' ? { rating } : {}),
  })
  const [deleteFeedback, { isLoading: isDeleting }] = useDeleteFeedbackMutation()

  const feedbacks = data?.data ?? []
  const meta = data?.meta

  const showToast = (message: string, variant: ToastState['variant']) => setToast({ show: true, message, variant })

  const closeModal = () => {
    if (!isDeleting) setDeleteTarget(null)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteFeedback(deleteTarget._id).unwrap()
      // if we deleted the last item on this page, go back one page
      if (feedbacks.length === 1 && page > 1) setPage((p) => p - 1)
      setDeleteTarget(null)
      showToast('Feedback deleted successfully', 'success')
    } catch (e: any) {
      setDeleteTarget(null)
      showToast(e?.data?.message || 'Failed to delete feedback', 'danger')
    }
  }

  const handleFilter = (value: string) => {
    setRating(value === '' ? '' : Number(value))
    setPage(1)
  }

  return (
    <>
      <Card>
        <Card.Header>
          <Row className="align-items-center g-2">
            <Col>
              <h4 className="mb-0">
                Feedback{' '}
                {meta && (
                  <Badge bg="secondary" pill>
                    {meta.total}
                  </Badge>
                )}
              </h4>
            </Col>
            <Col xs="auto">
              <Form.Select size="sm" value={rating} onChange={(e) => handleFilter(e.target.value)}>
                <option value="">All ratings</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} star{n > 1 ? 's' : ''}
                  </option>
                ))}
              </Form.Select>
            </Col>
          </Row>
        </Card.Header>

        <Card.Body>
          {isLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : isError ? (
            <Alert variant="danger" className="mb-0">
              Failed to load feedback.
            </Alert>
          ) : feedbacks.length === 0 ? (
            <p className="text-center text-muted py-5 mb-0">No feedback found.</p>
          ) : (
            <div className="table-responsive" style={{ opacity: isFetching ? 0.6 : 1 }}>
              <Table bordered hover className="align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 50 }}>#</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Rating</th>
                    <th style={{ minWidth: 240 }}>Message</th>
                    <th>Date</th>
                    <th style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {feedbacks.map((f, i) => (
                    <tr key={f._id}>
                      <td>{(page - 1) * LIMIT + i + 1}</td>
                      <td>{f.fullname}</td>
                      <td>
                        <a href={`mailto:${f.email}`}>{f.email}</a>
                      </td>
                      <td>
                        <Stars value={f.rating} />
                      </td>
                      <td style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{f.msg}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{f.createdAt}</td>
                      <td>
                        <Button size="sm" variant="outline-danger" onClick={() => setDeleteTarget(f)}>
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>

        {meta && meta.totalPages > 1 && (
          <Card.Footer className="d-flex justify-content-between align-items-center">
            <small className="text-muted">
              Page {meta.page} of {meta.totalPages}
            </small>
            <Pagination className="mb-0" size="sm">
              <Pagination.Prev disabled={page === 1} onClick={() => setPage((p) => p - 1)} />
              {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                .filter((n) => n === 1 || n === meta.totalPages || Math.abs(n - page) <= 1)
                .map((n, idx, arr) => (
                  <React.Fragment key={n}>
                    {idx > 0 && n - arr[idx - 1] > 1 && <Pagination.Ellipsis disabled />}
                    <Pagination.Item active={n === page} onClick={() => setPage(n)}>
                      {n}
                    </Pagination.Item>
                  </React.Fragment>
                ))}
              <Pagination.Next disabled={page === meta.totalPages} onClick={() => setPage((p) => p + 1)} />
            </Pagination>
          </Card.Footer>
        )}
      </Card>

      {/* Delete confirmation modal */}
      <Modal show={!!deleteTarget} onHide={closeModal} centered>
        <Modal.Header closeButton={!isDeleting}>
          <Modal.Title>Delete feedback</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Are you sure you want to delete the feedback from <strong>{deleteTarget?.fullname}</strong>? This action cannot be undone.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={closeModal} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? (
              <>
                <Spinner as="span" animation="border" size="sm" className="me-2" />
                Deleting...
              </>
            ) : (
              'Delete'
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Toast */}
      <ToastContainer position="top-end" className="p-3" style={{ zIndex: 2000, position: 'fixed' }}>
        <Toast show={toast.show} onClose={() => setToast((t) => ({ ...t, show: false }))} bg={toast.variant} delay={3000} autohide>
          <Toast.Body className="text-white d-flex justify-content-between align-items-center">
            <span>{toast.message}</span>
            <button
              type="button"
              className="btn-close btn-close-white ms-3"
              aria-label="Close"
              onClick={() => setToast((t) => ({ ...t, show: false }))}
            />
          </Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default Page
