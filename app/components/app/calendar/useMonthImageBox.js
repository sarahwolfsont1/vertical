import { computed, reactive } from 'vue'
import { useCssVariables } from '@/stores/cssVariableStore'

// The page is always 12in (864pt) wide; the image can span the padded width.
const PAGE_WIDTH = 864

// Width-to-height ratio of the cropped part of an image.
export function cropAspect(image) {
  return image.aspect * image.crop.w / image.crop.h
}

// Shared layout for every month's image: the largest size that fits the
// maximum width and height while keeping the crop's shape.
export function useMonthImageBox() {
  const { bindVariableFloat } = useCssVariables()
  const maxHeight = bindVariableFloat('--calendar_month-image_height', 'pt')
  const widthPercent = bindVariableFloat('--calendar_month-image_width', '')
  const left = bindVariableFloat('--calendar_page_padding-left', 'pt')
  const right = bindVariableFloat('--calendar_page_padding-right', 'pt')
  const radius = bindVariableFloat('--calendar_month-image_border-radius', 'pt')

  const contentWidth = computed(() => PAGE_WIDTH - left.value - right.value)
  const maxWidth = computed(() => contentWidth.value * widthPercent.value / 100)

  function sizeFor(aspect) {
    const width = Math.min(maxWidth.value, maxHeight.value * aspect)
    return { width, height: width / aspect }
  }

  return reactive({
    maxHeight,
    widthPercent,
    maxWidth,
    radius,
    aspect: computed(() => maxWidth.value / Math.max(1, maxHeight.value)),
    sizeFor,
  })
}
