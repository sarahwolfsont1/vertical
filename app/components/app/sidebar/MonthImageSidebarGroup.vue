<script setup>
import { computed, ref } from 'vue'
import { RotateCcw, TrashIcon, TriangleAlert } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { DropTarget } from '@/components/ui/drop-target'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import Slider from '@/components/ui/slider/Slider.vue'
import { cropAspect, useMonthImageBox } from '@/components/app/calendar/useMonthImageBox'
import { fitRatio } from '@/components/app/calendar/cropMath'
import { monthName, useCalendarStore } from '@/stores/calendarStore'
import { fullCrop, useMonthImages } from '@/stores/monthImageStore'
import { useCssVariables } from '@/stores/cssVariableStore'
import CropEditor from './CropEditor.vue'

const calendar = useCalendarStore()
const images = useMonthImages()
images.load()

const box = useMonthImageBox()
const spaceBelow = useCssVariables().bindVariableFloat('--calendar_month-image_margin-bottom', 'pt')

const label = computed(() => monthName(calendar.currentMonth) + ' ' + calendar.currentYear)

// Ratio locks are stored by name so "Original" and "Fill box" follow the image and layout.
const ratios = computed(() => [
  { value: 'free', label: 'Free', ratio: null },
  { value: 'original', label: 'Original', ratio: images.current?.aspect ?? 1 },
  { value: 'box', label: 'Fill max size', ratio: box.aspect },
  { value: '1:1', label: 'Square', ratio: 1 },
  { value: '4:3', label: '4:3', ratio: 4 / 3 },
  { value: '3:2', label: '3:2', ratio: 3 / 2 },
  { value: '16:9', label: '16:9', ratio: 16 / 9 },
  { value: '3:4', label: '3:4 portrait', ratio: 3 / 4 },
])
const lock = computed(() => ratios.value.find(option => option.value === (images.current?.lock ?? 'free')))

function setLock(value) {
  const option = ratios.value.find(entry => entry.value === value)
  const image = images.current
  const crop = option.ratio ? fitRatio(image.crop, option.ratio, image.aspect) : image.crop
  images.updateCurrent({ lock: value === 'free' ? null : value, crop })
}

function resetCrop() {
  const image = images.current
  const crop = lock.value.ratio ? fitRatio(fullCrop, lock.value.ratio, image.aspect) : { ...fullCrop }
  images.updateCurrent({ crop })
}

const printed = computed(() => {
  const { width, height } = box.sizeFor(cropAspect(images.current))
  return (width / 72).toFixed(1) + ' × ' + (height / 72).toFixed(1) + ' in'
})

// When the image pushes the date grid past the bottom margin, the tallest
// max height that fits. Lowering it to this works whether height or width
// currently limits the image.
const fit = computed(() => {
  const overflow = images.pageOverflow
  if (!overflow || !images.showsImage) return null
  const { height } = box.sizeFor(cropAspect(images.current))
  const maxHeight = Math.floor(height - overflow)
  return { inches: Math.max(0.1, Math.round(overflow / 7.2) / 10), maxHeight: maxHeight >= 36 ? maxHeight : null }
})

const error = ref('')
const fileInput = ref(null)

async function upload(file) {
  error.value = ''
  if (!file) return
  try {
    await images.setCurrentImage(file)
  } catch {
    error.value = 'Could not use ' + file.name + '. Choose a JPEG, PNG, WebP, or GIF image.'
  }
}

async function replace(event) {
  await upload(event.target.files?.[0])
  event.target.value = ''
}
</script>

<template>
  <div class="grid min-w-0 gap-3">
    <template v-if="images.current">
      <CropEditor
        :image="images.current"
        :label="'Image for ' + label"
        :ratio="lock.ratio"
        @update:crop="images.updateCurrent({ crop: $event })"
      />

      <div class="flex items-center justify-between gap-3 text-xs font-medium">
        Crop shape
        <Select :model-value="lock.value" @update:model-value="setLock">
          <SelectTrigger aria-label="Crop shape" class="h-8 w-[55%] bg-background text-xs shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem v-for="option in ratios" :key="option.value" :value="option.value">
                {{ option.label }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div class="grid grid-cols-3 gap-2">
        <Button size="sm" variant="outline" class="gap-1.5 text-xs" @click="resetCrop">
          <RotateCcw class="size-3.5" aria-hidden="true" />
          Uncrop
        </Button>
        <Button size="sm" variant="outline" class="text-xs" @click="fileInput.click()">
          Replace
        </Button>
        <Button size="sm" variant="outline" class="gap-1.5 text-xs" @click="images.removeCurrentImage()">
          <TrashIcon class="size-3.5" aria-hidden="true" />
          Remove
        </Button>
      </div>
      <input ref="fileInput" type="file" accept="image/*" class="hidden" @change="replace" />

      <div class="mt-1.5 grid gap-2 border-t border-sidebar-border pt-4">
        <div class="flex items-baseline justify-between">
          <p class="text-xs font-medium">Size, every month</p>
          <p class="text-[11px] tabular-nums text-muted-foreground">Prints at {{ printed }}</p>
        </div>
        <Slider v-model="box.widthPercent" label="Max width" :min="10" :max="100">
          <template #value>
            <span class="text-muted-foreground tabular-nums">{{ box.widthPercent }}%</span>
          </template>
        </Slider>
        <Slider v-model="box.maxHeight" label="Max height" :min="36" :max="720" />
        <div
          v-if="fit"
          role="status"
          class="flex items-start gap-2 rounded-md bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-900"
        >
          <TriangleAlert class="mt-px size-3.5 shrink-0" aria-hidden="true" />
          <p class="flex-1">
            <template v-if="fit.maxHeight">
              The image pushes the calendar {{ fit.inches }} in past the bottom margin.
              Lower max height to {{ fit.maxHeight }} pt or less.
            </template>
            <template v-else>
              The calendar runs {{ fit.inches }} in past the bottom margin. Use a
              smaller image, less space below, or less page padding.
            </template>
          </p>
          <Button
            v-if="fit.maxHeight"
            size="sm"
            variant="outline"
            class="-my-0.5 h-6 shrink-0 border-amber-300 bg-white px-2 text-[11px] text-amber-900 hover:bg-amber-100"
            @click="box.maxHeight = fit.maxHeight"
          >
            Fit
          </Button>
        </div>
        <div class="grid grid-cols-2 gap-5">
          <Slider v-model="spaceBelow" label="Space below" :min="0" :max="96" />
          <Slider v-model="box.radius" label="Corner radius" :min="0" :max="48" />
        </div>
      </div>
    </template>
    <DropTarget
      v-else
      accept="image/*"
      :label="'Drop an image for ' + monthName(calendar.currentMonth) + ', or click to choose'"
      @selected="upload"
    />
    <p v-if="!images.current" class="text-xs text-muted-foreground">
      Until you add one, {{ monthName(calendar.currentMonth) }} shows its name as text.
    </p>
    <p v-if="error" role="alert" class="text-xs text-destructive">{{ error }}</p>
  </div>
</template>
