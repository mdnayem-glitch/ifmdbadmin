'use client'

import { useCreateAdvertiseMutation } from '@/store/advertiseApi'
import { yupResolver } from '@hookform/resolvers/yup'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row, Toast, ToastContainer } from 'react-bootstrap'
import { FieldErrors, Resolver, UseFormRegister, useForm } from 'react-hook-form'
import * as yup from 'yup'

const MAX_SIZE_MB = 5

type FormValues = {
  title: string
  subtitle: string
  badge: string
  btntext: string
  link?: string
  status: 'active' | 'inactive'
}

type ToastState = { show: boolean; message: string; variant: 'success' | 'danger' }

const schema = yup.object({
  title: yup.string().trim().required('Title is required'),
  subtitle: yup.string().trim().required('Subtitle is required'),
  badge: yup.string().trim().required('Badge is required'),
  btntext: yup.string().trim().required('Button text is required'),
  link: yup.string().trim().url('Must be a valid URL').optional(),
  status: yup.string().oneOf(['active', 'inactive']).required('Status is required'),
})

const TEXT_FIELDS = [
  { name: 'title', label: 'Title', placeholder: 'Enter title' },
  { name: 'subtitle', label: 'Subtitle', placeholder: 'Enter subtitle' },
  { name: 'badge', label: 'Badge', placeholder: 'e.g. New' },
  { name: 'btntext', label: 'Button Text', placeholder: 'e.g. Read Now' },
] as const

/* ---------- Form card ---------- */

const GeneralInformationCard = ({
  register,
  errors,
  preview,
  imageError,
  onImageChange,
}: {
  register: UseFormRegister<FormValues>
  errors: FieldErrors<FormValues>
  preview: string | null
  imageError: string
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}) => (
  <Card>
    <CardHeader>
      <CardTitle as={'h4'}>Add Advertise</CardTitle>
    </CardHeader>
    <CardBody>
      <Row>
        {TEXT_FIELDS.map(({ name, label, placeholder }) => (
          <Col lg={6} key={name}>
            <div className="mb-3">
              <label className="form-label">{label}</label>
              <input type="text" className={`form-control ${errors[name] ? 'is-invalid' : ''}`} placeholder={placeholder} {...register(name)} />
              {errors[name] && <div className="invalid-feedback">{errors[name]?.message}</div>}
            </div>
          </Col>
        ))}

        <Col lg={6}>
          <div className="mb-3">
            <label className="form-label">Link (optional)</label>
            <input type="url" className={`form-control ${errors.link ? 'is-invalid' : ''}`} placeholder="https://example.com" {...register('link')} />
            {errors.link && <div className="invalid-feedback">{errors.link.message}</div>}
          </div>
        </Col>

        <Col lg={6}>
          <div className="mb-3">
            <label className="form-label">Status</label>
            <select className={`form-select ${errors.status ? 'is-invalid' : ''}`} {...register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            {errors.status && <div className="invalid-feedback">{errors.status.message}</div>}
          </div>
        </Col>

        <Col lg={6}>
          <div className="mb-3">
            <label className="form-label">Upload Advertise</label>
            <input type="file" accept="image/*" className={`form-control ${imageError ? 'is-invalid' : ''}`} onChange={onImageChange} />
            {imageError && <div className="invalid-feedback">{imageError}</div>}
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Preview" className="mt-2 img-fluid rounded border" style={{ maxHeight: 160, objectFit: 'contain' }} />
            )}
          </div>
        </Col>
      </Row>
    </CardBody>
  </Card>
)

/* ---------- Page ---------- */

const AdvertiseAdd = () => {
  const router = useRouter()
  const [createAdvertise, { isLoading }] = useCreateAdvertiseMutation()

  const [image, setImage] = useState<File | null>(null)
  const [imageError, setImageError] = useState('')
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' })

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as Resolver<FormValues>,
    defaultValues: { title: '', subtitle: '', badge: '', btntext: '', link: '', status: 'active' },
  })

  // preview of the selected file (freed when it changes)
  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const showMessage = (message: string, variant: ToastState['variant']) => setToast({ show: true, message, variant })

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null
    setImageError('')

    if (selected && !selected.type.startsWith('image/')) {
      setImage(null)
      setImageError('Please select an image file')
      return
    }
    if (selected && selected.size > MAX_SIZE_MB * 1024 * 1024) {
      setImage(null)
      setImageError(`Image must be smaller than ${MAX_SIZE_MB} MB`)
      return
    }
    setImage(selected)
  }

  const onSubmit = async (values: FormValues) => {
    if (!image) {
      setImageError('Image is required')
      return
    }

    const formData = new FormData()
    formData.append('title', values.title)
    formData.append('subtitle', values.subtitle)
    formData.append('badge', values.badge)
    formData.append('btntext', values.btntext)
    formData.append('status', values.status)
    if (values.link) formData.append('link', values.link)
    formData.append('image', image)

    try {
      await createAdvertise(formData).unwrap()
      showMessage('Advertise created successfully!', 'success')
      setTimeout(() => router.push('/advertise/advertise-list'), 1500)
    } catch (err: any) {
      showMessage(err?.data?.message || 'Failed to create Advertise', 'danger')
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <GeneralInformationCard register={register} errors={errors} preview={preview} imageError={imageError} onImageChange={handleImageChange} />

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

      <ToastContainer className="p-3" position="top-end" style={{ position: 'fixed', zIndex: 9999 }}>
        <Toast onClose={() => setToast((t) => ({ ...t, show: false }))} show={toast.show} delay={3000} autohide bg={toast.variant}>
          <Toast.Body className="text-white">{toast.message}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default AdvertiseAdd
