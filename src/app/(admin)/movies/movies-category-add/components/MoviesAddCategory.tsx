'use client'
import TextFormInput from '@/components/form/TextFormInput'
import { yupResolver } from '@hookform/resolvers/yup'
import React, { useState } from 'react'
import * as yup from 'yup'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row, Toast, ToastContainer } from 'react-bootstrap'
import { Control, Controller, useForm } from 'react-hook-form'
import { useRouter } from 'next/navigation'
import { useCreateMovieCategoryMutation } from '@/store/movieCategory'

type FormValues = {
  title: string
  categoryImg: File
  status: string
}

type GeneralInformationCardProps = {
  control: Control<FormValues>
}

const GeneralInformationCard = ({ control }: GeneralInformationCardProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle as={'h4'}>Add Movie Category</CardTitle>
      </CardHeader>
      <CardBody>
        <Row>
          {/* Title */}
          <Col lg={6}>
            <div className="mb-3">
              <TextFormInput control={control} name="title" label="Category Name" placeholder="Enter Name" />
            </div>
          </Col>

          {/* Status */}
          <Col lg={6}>
            <label className="form-label">Status</label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <select className="form-control form-select" {...field}>
                  <option value="">Select Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              )}
            />
          </Col>

          {/* Category Image */}
          <Col lg={6}>
            <div className="mt-3">
              <label className="form-label">Category Image</label>
              <Controller
                name="categoryImg"
                control={control}
                render={({ field, fieldState }) => (
                  <>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className={`form-control ${fieldState.error ? 'is-invalid' : ''}`}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      onChange={(e) => field.onChange(e.target.files?.[0])}
                    />
                    {fieldState.error && <div className="invalid-feedback">{fieldState.error.message}</div>}
                    {field.value && (
                      <img
                        src={URL.createObjectURL(field.value)}
                        alt="Preview"
                        className="rounded mt-2"
                        style={{ width: 96, height: 96, objectFit: 'cover' }}
                      />
                    )}
                  </>
                )}
              />
            </div>
          </Col>
        </Row>
      </CardBody>
    </Card>
  )
}

const MoviesAddCategory = () => {
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [toastVariant, setToastVariant] = useState<'success' | 'danger'>('success')
  const [showToast, setShowToast] = useState(false)

  const router = useRouter()
  const [createCategory, { isLoading }] = useCreateMovieCategoryMutation()

  const messageSchema = yup.object({
    title: yup.string().required('Please enter title'),
    categoryImg: yup
      .mixed<File>()
      .required('Please select category image')
      .test('fileSize', 'Image must be 2 MB or smaller', (file) => !file || file.size <= 2 * 1024 * 1024),
    status: yup.string().required('Please select status'),
  })

  const { reset, handleSubmit, control } = useForm<FormValues>({
    resolver: yupResolver(messageSchema),
    defaultValues: { title: '', categoryImg: undefined, status: '' },
  })

  const showMessage = (msg: string, type: 'success' | 'danger' = 'success') => {
    setToastMessage(msg)
    setToastVariant(type)
    setShowToast(true)
  }

  const onSubmit = async (values: FormValues) => {
    try {
      const formData = new FormData()
      formData.append('title', values.title.trim())
      formData.append('status', values.status.toLowerCase())
      formData.append('categoryImg', values.categoryImg)
      await createCategory(formData).unwrap() // ✅ send FormData
      showMessage('Category created successfully!', 'success')
      setTimeout(() => {
        router.push('/movies/movies-category-list')
      }, 2000)
      reset()
    } catch (err: any) {
      console.error('Error:', err)
      showMessage(err?.data?.message || 'Failed to create category', 'danger')
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)}>
        <GeneralInformationCard control={control} />

        <div className="p-3 bg-light mb-3 rounded">
          <Row className="justify-content-end g-2">
            <Col lg={2}>
              <Button variant="success" type="submit" className="w-100" disabled={isLoading}>
                {isLoading ? 'Saving...' : 'Save'}
              </Button>
            </Col>
          </Row>
        </div>
      </form>

      {/* ✅ Toast */}
      <ToastContainer className="p-3" position="top-end" style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999 }}>
        <Toast onClose={() => setShowToast(false)} show={showToast} delay={3000} autohide bg={toastVariant}>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default MoviesAddCategory
