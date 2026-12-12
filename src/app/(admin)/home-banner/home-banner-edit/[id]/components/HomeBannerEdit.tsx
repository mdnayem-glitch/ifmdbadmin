'use client'

import { useParams, useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { Spinner, Toast, ToastContainer } from 'react-bootstrap'

import { useGetHomeBannerByIdQuery, useUpdateHomeBannerMutation } from '@/store/homeBannerApi'
import BannerForm from '../../../components/BannerForm'

const HomeBannerEdit = () => {
  const router = useRouter()
  const params = useParams()
  const id = typeof params?.id === 'string' ? params.id : ''
  const { data: banner, isLoading, isError } = useGetHomeBannerByIdQuery(id, { skip: !id })
  const [updateHomeBanner, { isLoading: isSaving }] = useUpdateHomeBannerMutation()
  const [toast, setToast] = useState<{ msg: string; bg: 'success' | 'danger' } | null>(null)

  const onSave = async (data: FormData) => {
    try {
      await updateHomeBanner({ id, data }).unwrap()
      setToast({ msg: 'Banner updated successfully!', bg: 'success' })
      setTimeout(() => router.push('/home-banner'), 1500)
    } catch (err: any) {
      setToast({ msg: err?.data?.message || 'Failed to update banner', bg: 'danger' })
    }
  }

  if (isLoading)
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  if (isError || !banner) return <div className="text-danger">Failed to load banner data.</div>

  return (
    <>
      <BannerForm heading="Edit Banner" banner={banner} isSaving={isSaving} onSave={onSave} />
      <ToastContainer className="p-3 position-fixed" position="top-end" style={{ zIndex: 9999 }}>
        <Toast show={!!toast} onClose={() => setToast(null)} delay={3000} autohide bg={toast?.bg}>
          <Toast.Body className="text-white">{toast?.msg}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default HomeBannerEdit
