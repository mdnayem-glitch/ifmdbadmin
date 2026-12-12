'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardBody, Row, Col, Badge, Button, Spinner, Table } from 'react-bootstrap'
import Link from 'next/link'
import { useGetWatchVideoByIdQuery } from '@/store/watchVideosApi'
import {
  FaEdit,
  FaArrowLeft,
  FaPlay,
  FaClock,
  FaEye,
  FaStar,
  FaCalendar,
  FaGlobe,
  FaTags,
  FaUsers,
  FaCrown,
  FaCheckCircle,
  FaTimesCircle,
  FaHome,
  FaLanguage,
} from 'react-icons/fa'

interface VideoDetailsProps {
  videoId: string
}

// Populated ref -> readable label
const refLabel = (r: any): string => (!r ? '' : typeof r === 'string' ? r : r.name || r.title || r._id || '')

const formatDuration = (seconds: number) => {
  if (!seconds) return '0m 0s'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return hrs > 0 ? `${hrs}h ${mins}m ${secs}s` : `${mins}m ${secs}s`
}

const formatDate = (date?: string) => (date ? new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A')

const formatDateTime = (date?: string) =>
  date ? new Date(date).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'published':
      return <Badge bg="success">Published</Badge>
    case 'draft':
      return <Badge bg="warning">Draft</Badge>
    case 'archived':
      return <Badge bg="secondary">Archived</Badge>
    default:
      return <Badge bg="secondary">{status}</Badge>
  }
}

const YesNo = ({ value }: { value: boolean }) =>
  value ? (
    <Badge bg="success">
      <FaCheckCircle className="me-1" />
      Yes
    </Badge>
  ) : (
    <Badge bg="secondary">
      <FaTimesCircle className="me-1" />
      No
    </Badge>
  )

const VideoDetails: React.FC<VideoDetailsProps> = ({ videoId }) => {
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useGetWatchVideoByIdQuery(videoId)
  const video = data as any

  if (isLoading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2">Loading video details...</p>
        </CardBody>
      </Card>
    )
  }

  if (isError || !video) {
    return (
      <Card>
        <CardBody className="text-center py-5 text-danger">
          <p>Failed to load video details.</p>
          <Button variant="outline-primary" onClick={() => refetch()}>
            Retry
          </Button>
          <Button variant="outline-secondary" className="ms-2" onClick={() => router.back()}>
            Go Back
          </Button>
        </CardBody>
      </Card>
    )
  }

  const channel = typeof video.channelId === 'object' ? video.channelId : null
  const popularGenres: any[] = Array.isArray(video.PopularGenres) ? video.PopularGenres : []
  const popularLanguages: any[] = Array.isArray(video.PopularLanguages) ? video.PopularLanguages : []
  const poster = video.thumbnailUrl || video.posterUrl

  return (
    <div className="video-details">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <Button variant="outline-secondary" onClick={() => router.back()}>
          <FaArrowLeft className="me-2" /> Back
        </Button>
        <Link href={`/watch-videos/videos-edit/${videoId}`}>
          <Button variant="primary">
            <FaEdit className="me-2" /> Edit Video
          </Button>
        </Link>
      </div>

      <Row>
        {/* ================= MAIN ================= */}
        <Col lg={8}>
          {/* Preview */}
          <Card className="mb-4">
            <CardBody className="p-0">
              <div className="position-relative" style={{ aspectRatio: '16/9', background: '#000' }}>
                {video.videoUrl?.includes('cloudflarestream') ? (
                  <iframe
                    src={video.videoUrl}
                    style={{ border: 'none', width: '100%', height: '100%' }}
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                    allowFullScreen
                  />
                ) : poster ? (
                  <div className="w-100 h-100 d-flex align-items-center justify-content-center position-relative">
                    <img src={poster} alt={video.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div className="position-absolute bg-dark bg-opacity-50 rounded-circle p-4">
                      <FaPlay className="text-white" size={32} />
                    </div>
                  </div>
                ) : (
                  <div className="w-100 h-100 d-flex align-items-center justify-content-center bg-secondary">
                    <FaPlay className="text-white" size={48} />
                  </div>
                )}
              </div>
            </CardBody>
          </Card>

          {/* Info */}
          <Card className="mb-4">
            <CardBody>
              <div className="d-flex justify-content-between align-items-start mb-3">
                <div>
                  <h3 className="mb-2">{video.title}</h3>
                  <div className="d-flex gap-2 flex-wrap">
                    {getStatusBadge(video.status)}
                    <Badge bg={video.videoType === 'series' ? 'info' : 'primary'}>{video.videoType === 'series' ? 'Series' : 'Movie'}</Badge>
                    {video.isFeatured && (
                      <Badge bg="warning">
                        <FaStar /> Featured
                      </Badge>
                    )}
                    {video.homeBanner && <Badge bg="danger">Home Banner</Badge>}
                    {video.isScheduled && <Badge bg="info">Scheduled</Badge>}
                    {video.isFree ? (
                      <Badge bg="success">Free</Badge>
                    ) : (
                      <Badge bg="dark">
                        <FaCrown /> Premium
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="text-end">
                  <h4 className="text-primary mb-0">{video.isFree ? 'Free' : `₹${video.defaultPrice ?? 0}`}</h4>
                </div>
              </div>

              <p className="text-muted">{video.description || 'No description available.'}</p>

              <Row className="g-3 mt-3">
                <Col xs={6} md={3}>
                  <div className="d-flex align-items-center gap-2">
                    <FaClock className="text-muted" />
                    <div>
                      <small className="text-muted d-block">Duration</small>
                      <strong>{formatDuration(video.duration)}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="d-flex align-items-center gap-2">
                    <FaEye className="text-muted" />
                    <div>
                      <small className="text-muted d-block">Views</small>
                      <strong>{video.viewCount?.toLocaleString() || 0}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="d-flex align-items-center gap-2">
                    <FaStar className="text-warning" />
                    <div>
                      <small className="text-muted d-block">Rating</small>
                      <strong>{video.averageRating ? Number(video.averageRating).toFixed(1) : 'N/A'}</strong>
                    </div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="d-flex align-items-center gap-2">
                    <FaCalendar className="text-muted" />
                    <div>
                      <small className="text-muted d-block">Release</small>
                      <strong>{formatDate(video.releaseDate)}</strong>
                    </div>
                  </div>
                </Col>
              </Row>
            </CardBody>
          </Card>

          {/* Home page & listing */}
          <Card className="mb-4">
            <CardBody>
              <h5 className="mb-3">
                <FaHome className="me-2" />
                Home Page & Listing
              </h5>
              <Row className="g-3">
                <Col md={6}>
                  <small className="text-muted d-block">Home Section</small>
                  <strong>{refLabel(video.homeSection) || 'Not assigned'}</strong>
                </Col>
                <Col md={6}>
                  <small className="text-muted d-block">Section Title</small>
                  <strong>{refLabel(video.homeSectionTitle) || 'Not assigned'}</strong>
                </Col>
                <Col md={6}>
                  <small className="text-muted d-block mb-1">Popular Genres</small>
                  <div className="d-flex flex-wrap gap-1">
                    {popularGenres.length ? (
                      popularGenres.map((g, i) => (
                        <Badge key={i} bg="primary" className="fw-normal">
                          {refLabel(g)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </div>
                </Col>
                <Col md={6}>
                  <small className="text-muted d-block mb-1">Popular Languages</small>
                  <div className="d-flex flex-wrap gap-1">
                    {popularLanguages.length ? (
                      popularLanguages.map((l, i) => (
                        <Badge key={i} bg="info" className="fw-normal">
                          {refLabel(l)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </div>
                </Col>
                <Col md={4}>
                  <small className="text-muted d-block">Card Layout</small>
                  <strong className="text-capitalize">{video.sectionType || 'vertical'}</strong>
                </Col>
                <Col md={4}>
                  <small className="text-muted d-block">Order</small>
                  <strong>{video.order ?? 0}</strong>
                </Col>
                <Col md={4}>
                  <small className="text-muted d-block">Home Banner</small>
                  <YesNo value={!!video.homeBanner} />
                </Col>
              </Row>
            </CardBody>
          </Card>

          {/* Genres & Tags */}
          <Card className="mb-4">
            <CardBody>
              <h5 className="mb-3">Genres & Tags</h5>
              <Row className="g-3">
                <Col md={6}>
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <FaTags className="text-muted" />
                    <strong>Genres</strong>
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {video.genres?.length > 0 ? (
                      video.genres.map((genre: string, idx: number) => (
                        <Badge key={idx} bg="primary" className="fw-normal">
                          {genre}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted">No genres</span>
                    )}
                  </div>
                </Col>
                <Col md={6}>
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <FaTags className="text-muted" />
                    <strong>Tags</strong>
                  </div>
                  <div className="d-flex flex-wrap gap-1">
                    {video.tags?.length > 0 ? (
                      video.tags.map((tag: string, idx: number) => (
                        <Badge key={idx} bg="secondary" className="fw-normal">
                          {tag}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted">No tags</span>
                    )}
                  </div>
                </Col>
              </Row>
            </CardBody>
          </Card>

          {/* Subtitles & audio */}
          {(video.subtitles?.length > 0 || video.audioTracks?.length > 0) && (
            <Card className="mb-4">
              <CardBody>
                <h5 className="mb-3">
                  <FaLanguage className="me-2" />
                  Subtitles & Audio
                </h5>
                <Row className="g-3">
                  <Col md={6}>
                    <h6>Subtitles</h6>
                    {video.subtitles?.length ? (
                      <div className="d-flex flex-wrap gap-1">
                        {video.subtitles.map((s: any, i: number) => (
                          <Badge key={i} bg={s.isActive ? 'dark' : 'secondary'} className="fw-normal">
                            {s.label || s.language}
                            {s.isDefault && ' ★'}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                    {video.defaultSubtitleLanguage && <small className="text-muted d-block mt-2">Default: {video.defaultSubtitleLanguage}</small>}
                  </Col>
                  <Col md={6}>
                    <h6>Audio Tracks</h6>
                    {video.audioTracks?.length ? (
                      <div className="d-flex flex-wrap gap-1">
                        {video.audioTracks.map((a: any, i: number) => (
                          <Badge key={i} bg={a.isActive ? 'dark' : 'secondary'} className="fw-normal">
                            {a.label || a.language}
                            {a.isDefault && ' ★'}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                    {video.defaultAudioLanguage && <small className="text-muted d-block mt-2">Default: {video.defaultAudioLanguage}</small>}
                  </Col>
                </Row>
              </CardBody>
            </Card>
          )}

          {/* Cast & Crew */}
          {(video.cast?.length > 0 || video.crew?.length > 0) && (
            <Card className="mb-4">
              <CardBody>
                <h5 className="mb-3">
                  <FaUsers className="me-2" />
                  Cast & Crew
                </h5>
                <Row className="g-4">
                  {video.cast?.length > 0 && (
                    <Col md={6}>
                      <h6>Cast</h6>
                      <div className="d-flex flex-wrap gap-2">
                        {video.cast.map((person: any, idx: number) => (
                          <div key={idx} className="d-flex align-items-center gap-2 bg-light rounded-pill px-3 py-1">
                            {person.image && (
                              <img
                                src={person.image}
                                alt={person.name}
                                width={24}
                                height={24}
                                className="rounded-circle"
                                style={{ objectFit: 'cover' }}
                              />
                            )}
                            <span>{person.name}</span>
                            {person.role && <small className="text-muted">({person.role})</small>}
                          </div>
                        ))}
                      </div>
                    </Col>
                  )}
                  {video.crew?.length > 0 && (
                    <Col md={6}>
                      <h6>Crew</h6>
                      <div className="d-flex flex-wrap gap-2">
                        {video.crew.map((person: any, idx: number) => (
                          <div key={idx} className="d-flex align-items-center gap-2 bg-light rounded-pill px-3 py-1">
                            {person.image && (
                              <img
                                src={person.image}
                                alt={person.name}
                                width={24}
                                height={24}
                                className="rounded-circle"
                                style={{ objectFit: 'cover' }}
                              />
                            )}
                            <span>{person.name}</span>
                            {person.designation && <small className="text-muted">({person.designation})</small>}
                          </div>
                        ))}
                      </div>
                    </Col>
                  )}
                </Row>
              </CardBody>
            </Card>
          )}

          {/* Seasons & Episodes */}
          {video.videoType === 'series' && video.seasons?.length > 0 && (
            <Card className="mb-4">
              <CardBody>
                <h5 className="mb-3">Seasons & Episodes</h5>
                {video.seasons.map((season: any, sIdx: number) => (
                  <div key={sIdx} className="mb-4">
                    <h6 className="bg-light p-2 rounded d-flex justify-content-between">
                      <span>
                        Season {season.seasonNumber}: {season.title || `Season ${season.seasonNumber}`}
                      </span>
                      {season.releaseDate && <small className="text-muted">{formatDate(season.releaseDate)}</small>}
                    </h6>
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Title</th>
                          <th>Duration</th>
                          <th>Price</th>
                          <th>Active</th>
                        </tr>
                      </thead>
                      <tbody>
                        {season.episodes?.map((ep: any, eIdx: number) => (
                          <tr key={eIdx}>
                            <td>{ep.episodeNumber}</td>
                            <td>{ep.title}</td>
                            <td>{formatDuration(ep.duration)}</td>
                            <td>{ep.isFree ? <Badge bg="success">Free</Badge> : `₹${ep.price ?? 0}`}</td>
                            <td>{ep.isActive ? <FaCheckCircle className="text-success" /> : <FaTimesCircle className="text-danger" />}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
        </Col>

        {/* ================= SIDEBAR ================= */}
        <Col lg={4}>
          {/* Channel */}
          <Card className="mb-4">
            <CardBody>
              <h6 className="mb-3">Channel</h6>
              {channel ? (
                <div className="d-flex align-items-center gap-3">
                  {channel.logoUrl ? (
                    <img src={channel.logoUrl} alt={channel.name} width={50} height={50} className="rounded-circle" style={{ objectFit: 'cover' }} />
                  ) : (
                    <div className="bg-primary rounded-circle d-flex align-items-center justify-content-center" style={{ width: 50, height: 50 }}>
                      <span className="text-white fw-bold">{channel.name?.charAt(0)}</span>
                    </div>
                  )}
                  <div>
                    <strong>{channel.name}</strong>
                    <small className="d-block text-muted">{channel.subscriberCount?.toLocaleString() || 0} subscribers</small>
                  </div>
                </div>
              ) : (
                <span className="text-muted">No channel assigned</span>
              )}
            </CardBody>
          </Card>

          {/* Details */}
          <Card className="mb-4">
            <CardBody>
              <h6 className="mb-3">Details</h6>
              <Table size="sm" borderless className="mb-0">
                <tbody>
                  <tr>
                    <td className="text-muted">Category</td>
                    <td>
                      <strong>{video.category || 'N/A'}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-muted">Age Rating</td>
                    <td>
                      <Badge bg="dark">{video.ageRating || 'N/A'}</Badge>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-muted">Languages</td>
                    <td>
                      {video.languages?.length > 0 ? (
                        <div className="d-flex flex-wrap gap-1">
                          {video.languages.map((lang: string, idx: number) => (
                            <Badge key={idx} bg="light" text="dark" className="border">
                              {lang}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        'N/A'
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-muted">Created</td>
                    <td>{formatDate(video.createdAt)}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Updated</td>
                    <td>{formatDate(video.updatedAt)}</td>
                  </tr>
                </tbody>
              </Table>
            </CardBody>
          </Card>

          {/* Visibility schedule */}
          {video.isScheduled && (
            <Card className="mb-4">
              <CardBody>
                <h6 className="mb-3">Visibility Schedule</h6>
                <Table size="sm" borderless className="mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">From</td>
                      <td>{formatDateTime(video.visibleFrom)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Until</td>
                      <td>{formatDateTime(video.visibleUntil)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Auto-delete</td>
                      <td>
                        <YesNo value={!!video.autoDeleteOnExpiry} />
                      </td>
                    </tr>
                  </tbody>
                </Table>
              </CardBody>
            </Card>
          )}

          {/* Country Pricing */}
          {video.countryPricing?.length > 0 && (
            <Card className="mb-4">
              <CardBody>
                <h6 className="mb-3">
                  <FaGlobe className="me-2" />
                  Country Pricing
                </h6>
                <Table size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Country</th>
                      <th>Price</th>
                      <th>Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {video.countryPricing.map((cp: any, idx: number) => (
                      <tr key={idx}>
                        <td>{cp.countryName}</td>
                        <td>
                          {cp.currency} {cp.price}
                        </td>
                        <td>{cp.isActive ? <FaCheckCircle className="text-success" /> : <FaTimesCircle className="text-danger" />}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </CardBody>
            </Card>
          )}

          {/* Status flags */}
          <Card>
            <CardBody>
              <h6 className="mb-3">Status</h6>
              <div className="d-flex flex-column gap-2">
                <div className="d-flex justify-content-between align-items-center">
                  <span>Active</span>
                  <YesNo value={!!video.isActive} />
                </div>
                <div className="d-flex justify-content-between align-items-center">
                  <span>Featured</span>
                  <YesNo value={!!video.isFeatured} />
                </div>
                <div className="d-flex justify-content-between align-items-center">
                  <span>Free</span>
                  <YesNo value={!!video.isFree} />
                </div>
              </div>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default VideoDetails
