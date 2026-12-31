<script setup>
  import { computed, ref, watch } from 'vue';
  import { cn } from '@/lib/utils';

  import { useCalendarStore, monthName, weekdayName } from "@/stores/calendarStore"
  import { useCssVariables } from '@/stores/cssVariableStore';
  import { useMonthImages } from '@/stores/monthImageStore';
  import { cropAspect, useMonthImageBox } from './useMonthImageBox';
  import CroppedImage from './CroppedImage.vue';
  import { measurePageOverflow } from '@/lib/pageOverflow';

  import LocalEventTrigger from './LocalEventTrigger.vue';
  import SketchyLine from './SketchyLine.vue';
  import EventPopover from './EventPopover.vue';
  import CalendarEvent from './CalendarEvent.vue';
  import CalendarStyle from './CalendarStyle.module.css';

  const { bindVariable } = useCssVariables()
  const store = useCalendarStore();
  const monthImages = useMonthImages();
  monthImages.load();
  const imageBox = useMonthImageBox();
  const imageSize = computed(() => {
    if (!monthImages.showsImage) return null
    const { width, height } = imageBox.sizeFor(cropAspect(monthImages.current))
    return { width: width + 'pt', height: height + 'pt' }
  });
  const yearLayer = bindVariable('--calendar_year_layer');
  const yearEdge = bindVariable('--calendar_year_overlay-edge');
  const yearOnImage = computed(() => monthImages.showsImage && yearLayer.value === 'overlay');

  const props = defineProps({
    class: { type: String, default: null, required: false },
    interactive: { type: Boolean, default: false, required: false },
    disabled: { type: Boolean, default: false, required: false },
  });

  const weekdayFormat = bindVariable('--calendar_day-of-week_format');
  const eventAlignment = bindVariable('--calendar_content_text-align');
  const cssPagePatternStyle = bindVariable('--calendar_page_background-pattern');
  const cssPagePatternClass = computed(() => {
    const key = `calendar-page-pattern-${cssPagePatternStyle.value}`;
    return CalendarStyle[key]
  });

  const sheet = ref(null)
  const grid = ref(null)

  // Read unscaled layout positions so zoom and the wall transform do not
  // change the anchor. Process in date order: a line can precede a new label.
  function alignLines() {
    const offsets = new Map()
    const right = eventAlignment.value === 'right'
    for (const item of grid.value?.querySelectorAll('[data-range-start], [data-range-line]') ?? []) {
      if (item.hasAttribute('data-range-line')) {
        item.style.marginInlineStart = (offsets.get(item.dataset.rangeLine) ?? 0) + 'px'
        continue
      }
      const column = item.parentElement
      const style = getComputedStyle(column)
      const distance = right
        ? column.offsetLeft + column.offsetWidth - item.offsetLeft - item.offsetWidth - parseFloat(style.paddingRight)
        : item.offsetLeft - column.offsetLeft - parseFloat(style.paddingLeft)
      offsets.set(item.dataset.rangeStart, Math.max(0, distance - parseFloat(getComputedStyle(item).marginLeft)))
    }
  }

  watch([grid, () => store.currentDays, eventAlignment], (_, __, onCleanup) => {
    if (!grid.value) return
    // Rebind when an import, edit, or month change replaces the labels.
    const observer = new ResizeObserver(alignLines)
    for (const label of grid.value.querySelectorAll('[data-range-start]')) observer.observe(label)
    alignLines()
    onCleanup(() => observer.disconnect())
  }, { flush: 'post' })

  // Tell the image settings when the page no longer fits its sheet, while
  // the person is still adjusting it.
  watch([sheet, grid, () => monthImages.showsImage, yearOnImage], (_, __, onCleanup) => {
    if (!props.interactive || !sheet.value || !grid.value) return
    const measure = () => { monthImages.pageOverflow = measurePageOverflow(sheet.value) }
    const observer = new ResizeObserver(measure)
    // The heading can grow and push the grid down without the grid resizing.
    observer.observe(sheet.value)
    for (const child of sheet.value.children) observer.observe(child)
    onCleanup(() => {
      observer.disconnect()
      monthImages.pageOverflow = 0
    })
  }, { flush: 'post' })

  function isWeekend(date) {
    const day = date.getDay()
    return (day === 0 || day === 6)
  }
</script>

<template>
  <div
    v-if="!props.disabled"
    ref="sheet"
    :class="cn(props.class, CalendarStyle.page, cssPagePatternClass)"
    :data-month-image="monthImages.showsImage || undefined"
  >
    <h2 v-if="!yearOnImage" :class="CalendarStyle.year">
      {{ store.currentYear }}
    </h2>
    <h1 v-if="monthImages.showsImage" :class="CalendarStyle.month_image_row">
      <CroppedImage
        :image="monthImages.current"
        :alt="monthName(store.currentMonth)"
        :class="CalendarStyle.month_image"
        :style="imageSize"
      >
        <span
          v-if="yearOnImage"
          :class="[CalendarStyle.year, CalendarStyle.year_overlay]"
          :data-edge="yearEdge"
        >
          {{ store.currentYear }}
        </span>
      </CroppedImage>
    </h1>
    <h1 v-else :class="CalendarStyle.month">
      {{ monthName(store.currentMonth) }}
    </h1>
    <div ref="grid" :class="CalendarStyle.date_grid" :data-alignment="eventAlignment" data-date-grid>
      <div
        v-for="day in store.currentDays"
        :key="day.date.toISOString()"
        :class="cn(CalendarStyle.date_row, isWeekend(day.date) && CalendarStyle.is_weekend)"
      >
        <div :class="CalendarStyle.day_labels">
          <div :class="CalendarStyle.col_date">
            {{ day.date.getDate() }}
          </div>
          <div :class="CalendarStyle.col_weekday">
            {{ weekdayName(day.date.getDay(), weekdayFormat) }}
          </div>
        </div>
        <div :class="CalendarStyle.col_content">
          <div v-if="day.continuations.length" :class="CalendarStyle.continuations">
            <EventPopover
              v-for="event in day.continuations"
              :key="event.key"
              :event="event"
              :interactive="interactive"
            >
              <component
                :is="interactive ? 'button' : 'span'"
                :type="interactive ? 'button' : undefined"
                :class="[CalendarStyle.continuation, event.highlighted && CalendarStyle.col_content_highlighted]"
                :data-range-line="event.key"
                :title="event.name"
                :role="interactive ? undefined : 'img'"
                :aria-label="event.name + (event.lineEnd === 'cap' ? ' ends today' : event.lineEnd === 'arrow' ? ' continues next month' : ' continues')"
              >
                <span
                  :class="[CalendarStyle.line, store.lineTexture === 'sketchy' && CalendarStyle.sketchy]"
                  :data-first-line="event.isFirstLine"
                  :data-line-end="event.lineEnd"
                  :style="{ height: event.lineEnd === 'cap' ? '50%' : undefined }"
                >
                  <SketchyLine
                    v-if="store.lineTexture === 'sketchy'"
                    :first="event.isFirstLine"
                    :end="event.lineEnd"
                    :flip="day.date.getDate() % 2 === 0"
                  />
                </span>
              </component>
            </EventPopover>
          </div>
          <CalendarEvent
            v-for="event in day.events"
            :key="event.key"
            :event="event"
            :interactive="interactive"
          />
        </div>
        <LocalEventTrigger
          v-if="props.interactive"
          :date="day.date"
        />
      </div>
    </div>
  </div>
</template>
