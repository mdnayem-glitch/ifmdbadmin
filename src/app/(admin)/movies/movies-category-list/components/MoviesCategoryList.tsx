'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useDeleteMovieCategoryMutation, useGetMovieCategoriesQuery } from '@/store/movieCategory'
import Link from 'next/link'
import React, { useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Modal, Row, Spinner, Toast, ToastContainer } from 'react-bootstrap'

const MoviesCategoryList = () => {
  const { data: categoryData = [], isLoading, isError } = useGetMovieCategoriesQuery()
  const [deleteCategory] = useDeleteMovieCategoryMutation()

  // Selection and delete state
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [idsToDelete, setIdsToDelete] = useState<string[]>([])
  const [showModal, setShowModal] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Toast state
  const [toastMessage, setToastMessage] = useState('')
  const [toastVariant, setToastVariant] = useState<'success' | 'danger'>('success')
  const [showToast, setShowToast] = useState(false)

  // Count only the selected rows that still exist
  const selected = categoryData.filter((category) => selectedIds.includes(category._id)).map((category) => category._id)
  const isAllSelected = categoryData.length > 0 && selected.length === categoryData.length

  const showMessage = (msg: string, type: 'success' | 'danger' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  const toggleAll = () => {
    setSelectedIds(isAllSelected ? [] : categoryData.map((category) => category._id))
  }

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  const openDeleteModal = (ids: string[]) => {
    setIdsToDelete(ids)
    setShowModal(true)
  }

  const closeDeleteModal = () => {
    if (!isDeleting) setShowModal(false)
  }

  // Handles both single and bulk delete
  const handleDelete = async () => {
    setIsDeleting(true)
    const results = await Promise.allSettled(idsToDelete.map((id) => deleteCategory(id).unwrap()))
    const failedIds = idsToDelete.filter((_, index) => results[index].status === 'rejected')
    const deletedCount = idsToDelete.length - failedIds.length

    // Keep failed rows selected so they can be retried
    setSelectedIds((prev) => prev.filter((id) => !idsToDelete.includes(id) || failedIds.includes(id)))
    setIsDeleting(false)
    setShowModal(false)

    if (failedIds.length === 0) {
      showMessage(deletedCount === 1 ? 'Category deleted successfully!' : `${deletedCount} categories deleted successfully!`)
    } else {
      showMessage(`${deletedCount} deleted, ${failedIds.length} failed to delete`, 'danger')
    }
  }

  return (
    <>
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center gap-2">
              <CardTitle as={'h4'} className="grow mb-0">
                Movies Categories List
              </CardTitle>
              {selected.length > 0 && (
                <Button variant="danger" size="sm" onClick={() => openDeleteModal(selected)}>
                  Delete Selected ({selected.length})
                </Button>
              )}
              <Link href="/movies/movies-category-add" className="btn btn-sm btn-primary">
                + Add Categories
              </Link>
            </CardHeader>
            <CardBody>
              <div className="table-responsive">
                <table className="table table-bordered table-hover table-centered align-middle mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th className="text-center" style={{ width: 50 }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          aria-label="Select all categories"
                          checked={isAllSelected}
                          onChange={toggleAll}
                          disabled={categoryData.length === 0}
                        />
                      </th>
                      <th style={{ width: 100 }}>Image</th>
                      <th>Categories Name</th>
                      <th style={{ width: 130 }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading && (
                      <tr>
                        <td colSpan={4} className="text-center py-4">
                          <Spinner size="sm" animation="border" className="me-2" /> Loading categories...
                        </td>
                      </tr>
                    )}
                    {isError && !isLoading && (
                      <tr>
                        <td colSpan={4} className="text-center py-4 text-danger">
                          Failed to load categories
                        </td>
                      </tr>
                    )}
                    {!isLoading && !isError && categoryData.length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center py-4">
                          No categories found
                        </td>
                      </tr>
                    )}
                    {!isLoading &&
                      !isError &&
                      categoryData.map((category) => (
                        <tr key={category._id}>
                          <td className="text-center">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              aria-label={`Select ${category.title}`}
                              checked={selectedIds.includes(category._id)}
                              onChange={() => toggleOne(category._id)}
                            />
                          </td>
                          <td>
                            {category.categoryImg ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={category.categoryImg}
                                alt={category.title}
                                className="rounded border"
                                style={{ width: 48, height: 48, objectFit: 'cover' }}
                              />
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td>{category.title}</td>
                          <td>
                            <div className="d-flex gap-2">
                              <Link href={`/movies/movies-category-edit/${category._id}`} className="btn btn-soft-info btn-sm">
                                <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                              </Link>
                              <button type="button" className="btn btn-soft-danger btn-sm" onClick={() => openDeleteModal([category._id])}>
                                <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* Delete confirmation modal */}
      <Modal show={showModal} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton>
          <Modal.Title as="h5">Confirm Delete</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {idsToDelete.length === 1
            ? 'Are you sure you want to delete this category?'
            : `Are you sure you want to delete ${idsToDelete.length} categories?`}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={closeDeleteModal} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? (
              <>
                <Spinner size="sm" animation="border" className="me-2" />
                Deleting...
              </>
            ) : (
              'Delete'
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Toast notification */}
      <ToastContainer position="top-end" className="p-3" style={{ position: 'fixed', zIndex: 9999 }}>
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3000} autohide bg={toastVariant}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default MoviesCategoryList
