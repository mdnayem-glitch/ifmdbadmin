'use client'

import {
  IPopularLanguage,
  PopularLanguageStatus,
  useCreatePopularLanguageMutation,
  useDeletePopularLanguageMutation,
  useGetPopularLanguagesQuery,
  useUpdatePopularLanguageMutation,
} from '@/store/popularLanguagesApi'
import { useEffect, useMemo, useState } from 'react'
import { Alert, Badge, Button, Card, Modal, Spinner, Table, Toast, ToastContainer } from 'react-bootstrap'

const MAX_SIZE_MB = 5

type ToastState = { show: boolean; message: string; variant: 'success' | 'danger' }
type ModalState = { mode: 'add' } | { mode: 'edit'; item: IPopularLanguage } | null
type SavePayload = { title: string; status: PopularLanguageStatus; file: File | null }

/* ---------- Add / Edit modal ---------- */

const LanguageModal = ({
  state,
  isSaving,
  onClose,
  onSave,
}: {
  state: ModalState
  isSaving: boolean
  onClose: () => void
  onSave: (payload: SavePayload) => void
}) => {
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<PopularLanguageStatus>('active')
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<{ title?: string; img?: string }>({})

  const isEdit = state?.mode === 'edit'
  const currentImg = state?.mode === 'edit' ? state.item.img : ''

  // reset (and prefill when editing) whenever the modal opens or switches item
  useEffect(() => {
    if (state?.mode === 'edit') {
      setTitle(state.item.title ?? '')
      setStatus(state.item.status ?? 'active')
    } else {
      setTitle('')
      setStatus('active')
    }
    setFile(null)
    setErrors({})
  }, [state])

  // preview of the newly selected file (freed when it changes)
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null
    setErrors((prev) => ({ ...prev, img: undefined }))

    if (selected && !selected.type.startsWith('image/')) {
      setFile(null)
      setErrors((prev) => ({ ...prev, img: 'Please select an image file' }))
      return
    }
    if (selected && selected.size > MAX_SIZE_MB * 1024 * 1024) {
      setFile(null)
      setErrors((prev) => ({ ...prev, img: `Image must be smaller than ${MAX_SIZE_MB} MB` }))
      return
    }
    setFile(selected)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const next: { title?: string; img?: string } = {}
    if (!title.trim()) next.title = 'Title is required'
    if (!isEdit && !file) next.img = 'Image is required'

    if (Object.keys(next).length > 0) {
      setErrors(next)
      return
    }
    onSave({ title: title.trim(), status, file })
  }

  const shownImg = previewUrl || currentImg
  const canSubmit = !isSaving && title.trim().length > 0 && (isEdit || !!file) && !errors.img

  return (
    <Modal show={!!state} onHide={() => !isSaving && onClose()} centered>
      <form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton={!isSaving}>
          <Modal.Title>{isEdit ? 'Edit Popular Language' : 'Add Popular Language'}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {/* Title */}
          <div className="mb-3">
            <label className="form-label">Title</label>
            <input
              type="text"
              className={`form-control ${errors.title ? 'is-invalid' : ''}`}
              placeholder="e.g. Spanish"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value)
                setErrors((prev) => ({ ...prev, title: undefined }))
              }}
              disabled={isSaving}
            />
            {errors.title && <div className="invalid-feedback d-block">{errors.title}</div>}
          </div>

          {/* Status */}
          <div className="mb-3">
            <label className="form-label">Status</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value as PopularLanguageStatus)} disabled={isSaving}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Image */}
          <label className="form-label">{isEdit ? 'New image (optional)' : 'Image'}</label>
          <input
            type="file"
            accept="image/*"
            className={`form-control ${errors.img ? 'is-invalid' : ''}`}
            onChange={handleFile}
            disabled={isSaving}
          />
          {errors.img && <div className="invalid-feedback d-block">{errors.img}</div>}
          <div className="form-text">Upload the full card image. Max {MAX_SIZE_MB} MB.</div>

          {shownImg && (
            <div className="mt-3">
              <div className="small text-muted mb-1">{previewUrl ? 'New image' : 'Current image'}</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shownImg} alt="Preview" className="img-fluid rounded border" style={{ maxHeight: 160, objectFit: 'contain' }} />
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          <Button variant="light" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="success" disabled={!canSubmit}>
            {isSaving ? (
              <>
                <Spinner as="span" animation="border" size="sm" className="me-2" />
                Saving...
              </>
            ) : isEdit ? (
              'Update'
            ) : (
              'Add'
            )}
          </Button>
        </Modal.Footer>
      </form>
    </Modal>
  )
}

/* ---------- Page ---------- */

const PopularLanguages = () => {
  const [modal, setModal] = useState<ModalState>(null)
  const [deleteTarget, setDeleteTarget] = useState<IPopularLanguage | null>(null)
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' })

  const { data, isLoading, isFetching, isError } = useGetPopularLanguagesQuery()
  const [createLanguage, { isLoading: isCreating }] = useCreatePopularLanguageMutation()
  const [updateLanguage, { isLoading: isUpdating }] = useUpdatePopularLanguageMutation()
  const [deleteLanguage, { isLoading: isDeleting }] = useDeletePopularLanguageMutation()

  const languages = data ?? []
  const isSaving = isCreating || isUpdating

  const showToast = (message: string, variant: ToastState['variant']) => setToast({ show: true, message, variant })

  /* add / edit */
  const handleSave = async ({ title, status, file }: SavePayload) => {
    if (!modal) return

    const formData = new FormData()
    formData.append('title', title)
    formData.append('status', status)
    if (file) formData.append('img', file)

    try {
      if (modal.mode === 'edit') {
        await updateLanguage({ id: modal.item._id, formData }).unwrap()
        showToast('Popular language updated successfully', 'success')
      } else {
        await createLanguage(formData).unwrap()
        showToast('Popular language added successfully', 'success')
      }
      setModal(null)
    } catch (e: any) {
      showToast(e?.data?.message || 'Failed to save popular language', 'danger')
    }
  }

  /* delete */
  const closeDeleteModal = () => {
    if (!isDeleting) setDeleteTarget(null)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteLanguage(deleteTarget._id).unwrap()
      setDeleteTarget(null)
      showToast('Popular language deleted successfully', 'success')
    } catch (e: any) {
      setDeleteTarget(null)
      showToast(e?.data?.message || 'Failed to delete popular language', 'danger')
    }
  }

  return (
    <>
      <Card>
        <Card.Header className="d-flex justify-content-between align-items-center">
          <h4 className="mb-0">Popular Languages</h4>
          <Button variant="primary" size="sm" onClick={() => setModal({ mode: 'add' })}>
            + Add Language
          </Button>
        </Card.Header>

        <Card.Body>
          {isLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : isError ? (
            <Alert variant="danger" className="mb-0">
              Failed to load popular languages.
            </Alert>
          ) : languages.length === 0 ? (
            <p className="text-center text-muted py-5 mb-0">No popular languages added yet.</p>
          ) : (
            <div className="table-responsive" style={{ opacity: isFetching ? 0.6 : 1 }}>
              <Table bordered hover className="align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th style={{ width: 60 }}>#</th>
                    <th>Title</th>
                    <th>Image</th>
                    <th style={{ width: 110 }}>Status</th>
                    <th style={{ width: 170 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {languages.map((item, i) => (
                    <tr key={item._id}>
                      <td>{i + 1}</td>
                      <td>{item.title || <span className="text-muted">—</span>}</td>
                      <td>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.img}
                          alt={item.title || `Popular language ${i + 1}`}
                          style={{ width: 160, height: 64, objectFit: 'cover', borderRadius: 6 }}
                        />
                      </td>
                      <td>
                        {/* older cards without a status are treated as active */}
                        <Badge bg={item.status === 'inactive' ? 'secondary' : 'success'}>{item.status === 'inactive' ? 'Inactive' : 'Active'}</Badge>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button size="sm" variant="outline-primary" onClick={() => setModal({ mode: 'edit', item })}>
                            Edit
                          </Button>
                          <Button size="sm" variant="outline-danger" onClick={() => setDeleteTarget(item)}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Add / Edit modal */}
      <LanguageModal state={modal} isSaving={isSaving} onClose={() => setModal(null)} onSave={handleSave} />

      {/* Delete confirmation modal */}
      <Modal show={!!deleteTarget} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton={!isDeleting}>
          <Modal.Title>Delete popular language</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {deleteTarget && (
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={deleteTarget.img}
                alt={deleteTarget.title || 'To delete'}
                className="rounded border mb-3"
                style={{ maxHeight: 100, objectFit: 'contain' }}
              />
              <p className="mb-0">
                Are you sure you want to delete {deleteTarget.title ? <strong>{deleteTarget.title}</strong> : 'this card'}? This action cannot be
                undone.
              </p>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={closeDeleteModal} disabled={isDeleting}>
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

export default PopularLanguages
