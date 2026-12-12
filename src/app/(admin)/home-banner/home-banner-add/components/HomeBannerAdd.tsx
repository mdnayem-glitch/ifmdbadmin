'use client'

import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { Toast, ToastContainer } from 'react-bootstrap'

import { useCreateHomeBannerMutation } from '@/store/homeBannerApi'
import BannerForm from '../../components/BannerForm'

const HomeBannerAdd = () => {
  const router = useRouter()
  const [createHomeBanner, { isLoading }] = useCreateHomeBannerMutation()
  const [toast, setToast] = useState<{ msg: string; bg: 'success' | 'danger' } | null>(null)

  const onSave = async (data: FormData) => {
    try {
      await createHomeBanner(data).unwrap()
      setToast({ msg: 'Banner created successfully!', bg: 'success' })
      setTimeout(() => router.push('/home-banner'), 1500)
    } catch (err: any) {
      setToast({ msg: err?.data?.message || 'Failed to create banner', bg: 'danger' })
    }
  }

  return (
    <>
      <BannerForm heading="Add Banner" isSaving={isLoading} onSave={onSave} />
      <ToastContainer className="p-3 position-fixed" position="top-end" style={{ zIndex: 9999 }}>
        <Toast show={!!toast} onClose={() => setToast(null)} delay={3000} autohide bg={toast?.bg}>
          <Toast.Body className="text-white">{toast?.msg}</Toast.Body>
        </Toast>
      </ToastContainer>
    </>
  )
}

export default HomeBannerAdd
