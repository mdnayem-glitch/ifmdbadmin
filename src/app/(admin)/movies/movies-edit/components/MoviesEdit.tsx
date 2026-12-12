'use client'

import { useParams } from 'next/navigation'
import MoviesEditForm from './MoviesEditForm'

const MoviesEdit = () => {
  const { id } = useParams<{ id: string }>() // rename if your route folder isn't [id]

  return <MoviesEditForm id={id} />
}

export default MoviesEdit
