'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { useGetGeneralSettingsQuery, useUpdateGeneralSettingsMutation } from '@/store/generalSettingsApi'
import { useEffect, useMemo, useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row, Spinner, Toast, ToastContainer } from 'react-bootstrap'

/* ---------- Field config ---------- */

type TextKey =
  | 'number'
  | 'email'
  | 'address'
  | 'footercopyright'
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'twitter'
  | 'youtube'
  | 'googlePlayUrl'
  | 'applePlayUrl'

type FileKey = 'logo' | 'favicon' | 'googlePlayImg' | 'applePlayImg'

const TEXT_FIELDS: { name: TextKey; label: string; type: string; lg: number; as?: 'textarea' }[] = [
  { name: 'number', label: 'Mobile Number', type: 'text', lg: 6 },
  { name: 'email', label: 'Email Address', type: 'email', lg: 6 },
  { name: 'address', label: 'Address', type: 'text', lg: 12, as: 'textarea' },
  { name: 'footercopyright', label: 'Footer Copyright', type: 'text', lg: 12 },
  { name: 'facebook', label: 'Facebook', type: 'url', lg: 6 },
  { name: 'instagram', label: 'Instagram', type: 'url', lg: 6 },
  { name: 'linkedin', label: 'LinkedIn', type: 'url', lg: 6 },
  { name: 'twitter', label: 'Twitter', type: 'url', lg: 6 },
  { name: 'youtube', label: 'YouTube', type: 'url', lg: 6 },
  { name: 'googlePlayUrl', label: 'Google Play URL', type: 'url', lg: 6 },
  { name: 'applePlayUrl', label: 'Apple App Store URL', type: 'url', lg: 6 },
]

const FILE_FIELDS: { name: FileKey; label: string; width: number; height: number }[] = [
  { name: 'logo', label: 'Logo', width: 200, height: 60 },
  { name: 'favicon', label: 'Favicon', width: 40, height: 40 },
  { name: 'googlePlayImg', label: 'Google Play Badge', width: 160, height: 48 },
  { name: 'applePlayImg', label: 'Apple App Store Badge', width: 160, height: 48 },
]

type TextState = Record<TextKey, string>
type FileState = Record<FileKey, File | null>

const EMPTY_TEXT: TextState = {
  number: '',
  email: '',
  address: '',
  footercopyright: '',
  facebook: '',
  instagram: '',
  linkedin: '',
  twitter: '',
  youtube: '',
  googlePlayUrl: '',
  applePlayUrl: '',
}

const EMPTY_FILES: FileState = { logo: null, favicon: null, googlePlayImg: null, applePlayImg: null }

type ToastState = { show: boolean; message: string; variant: 'success' | 'danger' }

/* ---------- Image upload field with preview ---------- */

const ImageField = ({
  label,
  name,
  file,
  currentUrl,
  width,
  height,
  onChange,
}: {
  label: string
  name: FileKey
  file: File | null
  currentUrl?: string
  width: number
  height: number
  onChange: (name: FileKey, file: File | null) => void
}) => {
  // create the preview URL once per selected file and free it afterwards
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const src = previewUrl || currentUrl || ''

  return (
    <div className="mb-3">
      <label className="form-label">{label}</label>
      <input type="file" accept="image/*" className="form-control" onChange={(e) => onChange(name, e.target.files?.[0] ?? null)} />
      {src && (
        <div className="mt-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`${label} preview`} style={{ maxWidth: width, maxHeight: height, objectFit: 'contain', borderRadius: 4 }} />
        </div>
      )}
    </div>
  )
}

/* ---------- Page ---------- */

const GeneralSettings = () => {
  const [text, setText] = useState<TextState>(EMPTY_TEXT)
  const [files, setFiles] = useState<FileState>(EMPTY_FILES)
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', variant: 'success' })

  const { data: settings, isLoading, isError } = useGetGeneralSettingsQuery()
  const [updateGeneralSettings, { isLoading: isUpdating }] = useUpdateGeneralSettingsMutation()

  // fill the form when settings load / change
  useEffect(() => {
    if (!settings) return
    setText({
      number: settings.number || '',
      email: settings.email || '',
      address: settings.address || '',
      footercopyright: settings.footercopyright || '',
      facebook: settings.facebook || '',
      instagram: settings.instagram || '',
      linkedin: settings.linkedin || '',
      twitter: settings.twitter || '',
      youtube: settings.youtube || '',
      googlePlayUrl: settings.googlePlayUrl || '',
      applePlayUrl: settings.applePlayUrl || '',
    })
    setFiles(EMPTY_FILES)
  }, [settings])

  const showMessage = (message: string, variant: ToastState['variant']) => setToast({ show: true, message, variant })

  const handleText = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setText((prev) => ({ ...prev, [name]: value }))
  }

  const handleFile = (name: FileKey, file: File | null) => setFiles((prev) => ({ ...prev, [name]: file }))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const data = new FormData()

      // text fields (always sent, so a field can be cleared)
      TEXT_FIELDS.forEach(({ name }) => data.append(name, text[name].trim()))

      // images only if a new file was selected
      FILE_FIELDS.forEach(({ name }) => {
        const file = files[name]
        if (file) data.append(name, file)
      })

      await updateGeneralSettings(data).unwrap()
      showMessage('General settings updated successfully', 'success')
    } catch (error: any) {
      console.error('Error updating General Settings:', error)
      showMessage(error?.data?.message || 'Failed to update general settings', 'danger')
    }
  }

  if (isLoading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  }
  if (isError) return <div className="alert alert-danger">Error loading General Settings</div>

  return (
    <>
      <Row>
        <Col lg={12}>
          <Card>
            <CardHeader>
              <CardTitle as="h4" className="d-flex align-items-center gap-1">
                <IconifyIcon icon="solar:settings-bold-duotone" className="text-primary fs-20" />
                General Settings
              </CardTitle>
            </CardHeader>
            <CardBody>
              <form onSubmit={handleSave}>
                <Row>
                  {TEXT_FIELDS.map(({ name, label, type, lg, as }) => (
                    <Col lg={lg} key={name}>
                      <div className="mb-3">
                        <label className="form-label">{label}</label>
                        {as === 'textarea' ? (
                          <textarea name={name} rows={3} value={text[name]} onChange={handleText} className="form-control" />
                        ) : (
                          <input type={type} name={name} value={text[name]} onChange={handleText} className="form-control" />
                        )}
                      </div>
                    </Col>
                  ))}

                  {FILE_FIELDS.map(({ name, label, width, height }) => (
                    <Col lg={6} key={name}>
                      <ImageField
                        label={label}
                        name={name}
                        file={files[name]}
                        currentUrl={settings?.[name]}
                        width={width}
                        height={height}
                        onChange={handleFile}
                      />
                    </Col>
                  ))}

                  <Col lg={12} className="text-end">
                    <Button type="submit" variant="success" disabled={isUpdating}>
                      {isUpdating ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </Col>
                </Row>
              </form>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {/* Toast */}
      <ToastContainer position="top-end" className="p-3" style={{ zIndex: 9999, position: 'fixed' }}>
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

export default GeneralSettings
