'use client'

import React, { useEffect, useState } from 'react'
import { Alert, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap'
import PageTItle from '@/components/PageTItle'
import { IAboutUsContent, useGetAboutUsQuery, useUpdateAboutUsMutation } from '@/store/aboutUsApi'

const LABELS: Record<string, string> = {
  hero: 'Hero Section',
  stats: 'Statistics',
  services: 'What We Do',
  mission: 'Our Mission',
  cta: 'Bottom Banner',
  primaryButton: 'Primary Button',
  secondaryButton: 'Secondary Button',
  url: 'Link URL',
  items: 'Service Cards',
  values: 'Value Cards',
}

// Keys must match the icons your public page can render.
const ICONS = ['film', 'ticket', 'play', 'shield', 'money', 'globe', 'bolt']

const SECTIONS = ['hero', 'stats', 'services', 'mission', 'cta'] as const

const link = () => ({ label: '', url: '' })
const stat = () => ({ value: '', label: '' })
const card = () => ({ icon: ICONS[0], title: '', description: '' })
const list = <T,>(data: T[] | undefined, length: number, create: () => T) => (data?.length ? data : Array.from({ length }, create))

// Fills anything missing from the API response, so every field has a value.
const toForm = (data: Partial<IAboutUsContent>): IAboutUsContent => ({
  hero: {
    badge: '',
    title: '',
    highlight: '',
    description: '',
    ...data.hero,
    primaryButton: { ...link(), ...data.hero?.primaryButton },
    secondaryButton: { ...link(), ...data.hero?.secondaryButton },
  },
  stats: list(data.stats, 4, stat),
  services: {
    badge: '',
    title: '',
    subtitle: '',
    ...data.services,
    items: list(data.services?.items, 3, card),
  },
  mission: {
    badge: '',
    title: '',
    description: '',
    note: '',
    ...data.mission,
    values: list(data.mission?.values, 4, card),
  },
  cta: {
    title: '',
    subtitle: '',
    ...data.cta,
    button: { ...link(), ...data.cta?.button },
  },
})

const toLabel = (key: string) => LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1)

type FieldProps = {
  name: string
  value: unknown
  onChange: (value: unknown) => void
}

// Renders inputs for a string, an object or a list, following the data's shape.
const Field = ({ name, value, onChange }: FieldProps) => {
  if (typeof value === 'string') {
    return (
      <Form.Group className="mb-3">
        <Form.Label>{toLabel(name)}</Form.Label>
        {name === 'icon' ? (
          <Form.Select value={value} onChange={(e) => onChange(e.target.value)}>
            {ICONS.map((icon) => (
              <option key={icon} value={icon}>
                {icon}
              </option>
            ))}
          </Form.Select>
        ) : (
          <Form.Control
            required
            as={name === 'description' || name === 'subtitle' ? 'textarea' : 'input'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </Form.Group>
    )
  }

  if (Array.isArray(value)) {
    return (
      <Row>
        {value.map((item, index) => (
          <Col md={6} key={index}>
            <div className="border rounded p-3 mb-3">
              <h6>
                {toLabel(name)} {index + 1}
              </h6>
              <Fields value={item} onChange={(next) => onChange(value.map((old, i) => (i === index ? next : old)))} />
            </div>
          </Col>
        ))}
      </Row>
    )
  }

  return (
    <div className="mb-2">
      <h6 className="fw-bold">{toLabel(name)}</h6>
      <Fields value={value as object} onChange={onChange} />
    </div>
  )
}

const Fields = ({ value, onChange }: { value: object; onChange: (value: unknown) => void }) => (
  <>
    {Object.entries(value).map(([key, child]) => (
      <Field key={key} name={key} value={child} onChange={(next) => onChange({ ...value, [key]: next })} />
    ))}
  </>
)

const AboutUsPage = () => {
  const [form, setForm] = useState<IAboutUsContent | null>(null)
  const [message, setMessage] = useState<{ text: string; variant: 'success' | 'danger' } | null>(null)

  const { data, isLoading, isError } = useGetAboutUsQuery()
  const [updateAboutUs, { isLoading: isUpdating }] = useUpdateAboutUsMutation()

  useEffect(() => {
    if (data) setForm(toForm(data))
  }, [data])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form) return

    try {
      await updateAboutUs(form).unwrap()
      setMessage({ text: 'About Us updated successfully', variant: 'success' })
    } catch (error) {
      console.error('Error updating About Us:', error)
      setMessage({ text: 'Failed to update About Us', variant: 'danger' })
    }
  }

  if (isError) {
    return <div className="text-center py-5 text-danger">Error loading About Us</div>
  }

  if (isLoading || !form) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" />
      </div>
    )
  }

  return (
    <>
      <PageTItle title="About Us" />

      <Form onSubmit={handleSubmit}>
        {SECTIONS.map((section) => (
          <Card key={section} className="mb-3">
            <Card.Header as="h5">{toLabel(section)}</Card.Header>
            <Card.Body>
              <Field name={section} value={form[section]} onChange={(next) => setForm({ ...form, [section]: next })} />
            </Card.Body>
          </Card>
        ))}

        {message && (
          <Alert variant={message.variant} dismissible onClose={() => setMessage(null)}>
            {message.text}
          </Alert>
        )}

        <div className="p-3 bg-light mb-3 rounded text-end">
          <Button type="submit" disabled={isUpdating}>
            {isUpdating ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </Form>
    </>
  )
}

export default AboutUsPage
