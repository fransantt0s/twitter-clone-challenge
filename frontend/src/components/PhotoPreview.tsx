import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

interface PhotoPreviewProps {
  src: string
  label: string
  onClose: () => void
  /** Profile photos are circles; tweet images keep their rectangle. */
  shape?: 'circle' | 'rect'
}

/** Full-screen photo lightbox: Escape, the Close button or a backdrop click dismiss it. */
export function PhotoPreview({ src, label, onClose, shape = 'circle' }: PhotoPreviewProps) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      // Only one focusable control: keep Tab inside the dialog.
      if (event.key === 'Tab') {
        event.preventDefault()
        closeButton.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflow
      previouslyFocused?.focus()
    }
  }, [onClose])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        data-testid="photo-preview-backdrop"
        className="absolute inset-0 bg-black/85"
        onClick={onClose}
      />
      <button
        ref={closeButton}
        type="button"
        onClick={onClose}
        className="absolute left-4 top-4 z-10 rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold text-white hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
      >
        Close
      </button>
      <img
        src={src}
        alt={label}
        className={
          shape === 'circle'
            ? 'relative max-h-[85vh] w-full max-w-[min(85vh,800px)] rounded-full object-cover shadow-2xl'
            : 'relative max-h-[90vh] max-w-full rounded-lg object-contain shadow-2xl'
        }
      />
    </div>,
    document.body,
  )
}
