'use client'

import { yupResolver } from '@hookform/resolvers/yup'
import Image from 'next/image'
import React, { useEffect, useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { Controller, useForm } from 'react-hook-form'
import * as yup from 'yup'
import { BannerType, BANNER_TYPE_LABELS, BANNER_TYPE_IMAGE_SIZES, IHomeBanner } from '@/store/homeBannerApi'

const TEXT_FIELDS = [
  { name: 'movieName', label: 'Movie Name', placeholder: 'Enter movie name' },
  { name: 'duration', label: 'Duration', placeholder: '2h 15m' },
  { name: 'releaseYr', label: 'Release Year', placeholder: '2026' },
  { name: 'Language', label: 'Language', placeholder: 'Hindi' },
  { name: 'certidied', label: 'Certificate', placeholder: 'U/A' },
  { name: 'tags', label: 'Tags', placeholder: 'Action, Drama' },
] as const

const required = (label: string) => yup.string().trim().required(`Please enter ${label}`)

const schema = yup.object({
  movieName: required('movie name'),
  duration: required('duration'),
  releaseYr: required('release year'),
  Language: required('language'),
  certidied: required('certificate'),
  tags: required('tags'),
  shortDesc: required('short description'),
  bannerType: yup.string().required('Please select a banner page'),
  platform: yup.string().required('Please select a platform'),
  order: yup.string(),
  isActive: yup.string().required(),
})

const toValues = (b?: IHomeBanner) => ({
  movieName: b?.movieName ?? '',
  duration: b?.duration ?? '',
  releaseYr: b?.releaseYr ?? '',
  Language: b?.Language ?? '',
  certidied: b?.certidied ?? '',
  tags: b?.tags ?? '',
  shortDesc: b?.shortDesc ?? '',
  bannerType: b?.bannerType ?? 'home',
  platform: b?.platform ?? 'both',
  order: b?.order?.toString() ?? '',
  isActive: String(b?.isActive ?? true),
})

type ImageKey = 'movieNameImg' | 'MovieBanner'

const ImageInput = ({
  label,
  hint,
  current,
  file,
  onChange,
}: {
  label: string
  hint?: string
  current?: string
  file: File | null
  onChange: (file: File | null) => void
}) => {
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const src = preview || current

  return (
    <div className="mb-3">
      <label className="form-label">
        {label}
        {hint && <span className="ms-2 text-muted small">Recommended: {hint}</span>}
      </label>
      <input type="file" accept="image/*" className="form-control" onChange={(e) => onChange(e.target.files?.[0] || null)} />
      {src && <Image src={src} alt={label} width={160} height={80} unoptimized className="rounded mt-2" style={{ objectFit: 'contain' }} />}
    </div>
  )
}

type Props = {
  heading: string
  banner?: IHomeBanner
  isSaving: boolean
  onSave: (data: FormData) => Promise<void>
}

const BannerForm = ({ heading, banner, isSaving, onSave }: Props) => {
  const [files, setFiles] = useState<Record<ImageKey, File | null>>({ movieNameImg: null, MovieBanner: null })
  const [imageError, setImageError] = useState('')

  const { control, handleSubmit, watch } = useForm<any>({
    resolver: yupResolver(schema) as any,
    defaultValues: toValues(),
    values: banner ? toValues(banner) : undefined,
  })

  const bannerType = watch('bannerType') as BannerType
  const platform = watch('platform') as string
  const sizes = BANNER_TYPE_IMAGE_SIZES[bannerType]
  const sizeHint = !sizes
    ? undefined
    : platform === 'web'
      ? sizes.web
      : platform === 'mobile'
        ? sizes.mobile
        : `Web: ${sizes.web} / Mobile: ${sizes.mobile}`

  const submit = async (values: any) => {
    if (!banner && (!files.movieNameImg || !files.MovieBanner)) {
      setImageError('Please upload both images.')
      return
    }
    setImageError('')

    const formData = new FormData()
    Object.entries(values).forEach(([key, value]) => {
      if (value !== undefined && value !== '') formData.append(key, String(value))
    })
    if (files.movieNameImg) formData.append('movieNameImg', files.movieNameImg)
    if (files.MovieBanner) formData.append('MovieBanner', files.MovieBanner)
    await onSave(formData)
  }

  const select = (name: string, label: string, options: [string, string][]) => (
    <Col lg={6}>
      <div className="mb-3">
        <label className="form-label">{label}</label>
        <Controller
          control={control}
          name={name}
          render={({ field }) => (
            <select {...field} className="form-control form-select">
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          )}
        />
      </div>
    </Col>
  )

  return (
    <form onSubmit={handleSubmit(submit)}>
      <Card>
        <CardHeader>
          <CardTitle as="h4">{heading}</CardTitle>
        </CardHeader>
        <CardBody>
          <Row>
            {select('bannerType', 'Banner Page', Object.entries(BANNER_TYPE_LABELS))}
            {select('platform', 'Platform', [
              ['web', 'Web'],
              ['mobile', 'Mobile'],
              ['both', 'Both'],
            ])}

            {TEXT_FIELDS.map(({ name, label, placeholder }) => (
              <Col lg={6} key={name}>
                <div className="mb-3">
                  <label className="form-label">
                    {label} <span className="text-danger">*</span>
                  </label>
                  <Controller
                    control={control}
                    name={name}
                    render={({ field, fieldState }) => (
                      <>
                        <input {...field} className={`form-control ${fieldState.error ? 'is-invalid' : ''}`} placeholder={placeholder} />
                        <div className="invalid-feedback">{fieldState.error?.message}</div>
                      </>
                    )}
                  />
                </div>
              </Col>
            ))}

            <Col lg={12}>
              <div className="mb-3">
                <label className="form-label">
                  Short Description <span className="text-danger">*</span>
                </label>
                <Controller
                  control={control}
                  name="shortDesc"
                  render={({ field, fieldState }) => (
                    <>
                      <textarea {...field} rows={3} className={`form-control ${fieldState.error ? 'is-invalid' : ''}`} />
                      <div className="invalid-feedback">{fieldState.error?.message}</div>
                    </>
                  )}
                />
              </div>
            </Col>

            <Col lg={6}>
              <ImageInput
                label="Movie Name Image"
                current={banner?.movieNameImg}
                file={files.movieNameImg}
                onChange={(f) => setFiles((p) => ({ ...p, movieNameImg: f }))}
              />
            </Col>
            <Col lg={6}>
              <ImageInput
                label="Movie Banner"
                hint={sizeHint}
                current={banner?.MovieBanner}
                file={files.MovieBanner}
                onChange={(f) => setFiles((p) => ({ ...p, MovieBanner: f }))}
              />
            </Col>

            <Col lg={6}>
              <div className="mb-3">
                <label className="form-label">Order (lower = first)</label>
                <Controller control={control} name="order" render={({ field }) => <input {...field} type="number" className="form-control" />} />
              </div>
            </Col>
            {select('isActive', 'Status', [
              ['true', 'Active'],
              ['false', 'Inactive'],
            ])}
          </Row>
          {imageError && <div className="text-danger">{imageError}</div>}
        </CardBody>
      </Card>

      <div className="p-3 bg-light mb-3 rounded text-end">
        <Button variant="success" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </form>
  )
}

export default BannerForm
