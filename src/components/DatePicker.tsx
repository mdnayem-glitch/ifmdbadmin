'use client'

import React from 'react'
import Flatpickr from 'react-flatpickr'

export interface DatePickerProps {
  selected?: Date | null
  onChange: (date: Date | null) => void
  placeholderText?: string
  className?: string
  showTimeSelect?: boolean
  timeIntervals?: number
  minDate?: Date
  isClearable?: boolean
  dateFormat?: string
  showMonthDropdown?: boolean
  showYearDropdown?: boolean
  dropdownMode?: string
  selectsStart?: boolean
  selectsEnd?: boolean
  startDate?: Date | null
  endDate?: Date | null
}

/**
 * Drop-in DatePicker wrapper backed by react-flatpickr.
 */
const DatePicker: React.FC<DatePickerProps> = ({
  selected,
  onChange,
  placeholderText = 'Select date',
  className = 'form-control',
  showTimeSelect = false,
  timeIntervals = 15,
  minDate,
  isClearable = false,
}) => {
  return (
    <div className="position-relative w-100">
      <Flatpickr
        className={className}
        value={selected ?? ''}
        placeholder={placeholderText}
        options={{
          enableTime: showTimeSelect,
          minuteIncrement: timeIntervals,
          dateFormat: showTimeSelect ? 'd M Y, h:i K' : 'd M Y',
          minDate: minDate ?? undefined,
          monthSelectorType: 'dropdown',
        }}
        onChange={(dates: Date[]) => onChange(dates[0] ?? null)}
      />
      {isClearable && selected && (
        <button
          type="button"
          aria-label="Clear date"
          onClick={() => onChange(null)}
          className="btn btn-link btn-sm p-0 position-absolute top-50 end-0 translate-middle-y me-2 text-muted text-decoration-none"
          style={{ lineHeight: 1, fontSize: '1rem', zIndex: 2 }}>
          ×
        </button>
      )}
    </div>
  )
}

export default DatePicker
