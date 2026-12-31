<script>
  // calendar store is client-side only
  export const clientOnly = true;
</script>

<script setup>
  import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref } from 'vue';
  import { cn } from '@/lib/utils';

  import { useGoogleFonts } from '@/lib/useGoogleFonts';
  import { createPdf } from '@/lib/exportPdf';
  import PdfPreviewDialog from '@/components/app/PdfPreviewDialog.vue';
  import AppToaster from '@/components/app/AppToaster.vue';
  import { showToast } from '@/lib/toast';
  import { monthName, useCalendarStore } from '@/stores/calendarStore';
  import { useCssVariables } from '@/stores/cssVariableStore';
  import { useSettingsStore } from '@/stores/settingsStore';
  import { useMonthImages } from '@/stores/monthImageStore';

  import Slider from '@/components/ui/slider/Slider.vue';
  import { AccordionRoot } from 'radix-vue';
  import { Button } from '@/components/ui/button';
  import { Printer, FileDown, LoaderCircle, CalendarDays, FileUp, Grid2X2, Square, PaintBucket, Scaling, Type, List } from 'lucide-vue-next';
  import InspectorSection from '@/components/app/sidebar/InspectorSection.vue';
  import EventTextChoice from '@/components/app/editor/EventTextChoice.vue';
  import ColorField from '@/components/app/editor/ColorField.vue';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
  import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';

  import { BrandBadge } from '@/components/app';
  import { CalendarPage } from '@/components/app/calendar';

  import StylePresets from '@/components/app/sidebar/StylePresets.vue';
  import { PagePatternOptions } from '@/components/app/calendar/styles';
  import { FontEditor } from '@/components/app/editor';
  import { BetaWarningSidebarGroup, ImportICSSidebarGroup, MonthImageSidebarGroup, MonthSelectorSidebarGroup } from '@/components/app/sidebar';
  import DayLabelEditor from '@/components/app/editor/DayLabelEditor.vue';

  const SidebarDials = import.meta.env.DEV
    ? defineAsyncComponent(() => import("@/components/app/sidebar/SidebarDials.vue"))
    : null;
  import CalendarCanvas from '@/components/app/calendar/CalendarCanvas.vue';
  import WallPreview from '@/components/app/calendar/WallPreview.vue';
  const view = ref('calendar');
  const views = [
    { id: 'calendar', label: 'Calendar design' },
    { id: 'wall', label: 'On the wall' },
  ];
  const sidebarWidth = ref(20);
  const settings = useSettingsStore();

  useGoogleFonts();
  const calendarStore = useCalendarStore();
  const alignments = [
    { value: 'left', text: 'Left' },
    { value: 'right', text: 'Right' },
  ];
  const multiDayOptions = [
    { value: 'line', text: 'Draw line' },
    { value: 'repeat', text: 'Repeat name' },
  ];
  const lineTextures = [
    { value: 'clean', text: 'Clean' },
    { value: 'sketchy', text: 'Sketchy' },
  ];
  const timeFormats = [
    { value: '12h-upper', label: 'Uppercase AM and PM', text: '3:30 PM' },
    { value: '12h-lower', label: 'Lowercase am and pm', text: '3:30 pm' },
  ];
  const cssVariablesStore = useCssVariables();

  const { bindVariable, bindVariableFloat } = cssVariablesStore;

  const isPrinting = ref(true);
  function printCalendar() { window.print(); }

  // Renders the print page on the server, so the result doesn't depend on the
  // print dialog's destination or settings.
  const printPage = ref(null);
  const exporting = ref(false);
  const pdfPreview = ref(null);
  async function exportPdf() {
    exporting.value = true;
    isPrinting.value = true;
    try {
      await nextTick();
      const page = printPage.value?.firstElementChild;
      if (!page) throw new Error('Could not find the calendar page.');
      const month = monthName(calendarStore.currentMonth);
      const filename = `Vertical ${month} ${calendarStore.currentYear}.pdf`;
      pdfPreview.value = { ...(await createPdf(page)), filename };
    } catch (error) {
      showToast(error.message, { kind: 'error' });
    } finally {
      exporting.value = false;
    }
  }
  function beforePrint() {
    isPrinting.value = true;
  }
  function afterPrint() {
    isPrinting.value = false;
  }
  onMounted(() => {
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
  })
  onUnmounted(() => {
    window.removeEventListener('beforeprint', beforePrint);
    window.removeEventListener('afterprint', afterPrint);
  });

  const eventAlignment = bindVariable('--calendar_content_text-align');
  const eventPadding = bindVariableFloat('--calendar_content_padding', 'pt');
  const cssPagePattern = bindVariable('--calendar_page_background-pattern');
  const cssPageColorA = bindVariable('--calendar_page_background-color-a');
  const cssPageColorB = bindVariable('--calendar_page_background-color-b');
  const cssPageColorC = bindVariable('--calendar_page_background-color-c');
  const cssPagePatternSize = bindVariableFloat('--calendar_page_background-size', 'pt')

  const cssPagePaddingTop = bindVariableFloat('--calendar_page_padding-top', 'pt')
  const cssPagePaddingBottom = bindVariableFloat('--calendar_page_padding-bottom', 'pt')
  const cssPagePaddingRight = bindVariableFloat('--calendar_page_padding-right', 'pt')
  const cssPagePaddingLeft = bindVariableFloat('--calendar_page_padding-left', 'pt')

  const cssDaygridBorderColor  = bindVariable('--calendar_daygrid_border-color');
  const cssDaygridBorderWidth  = bindVariableFloat('--calendar_daygrid_border-width', 'pt');
  const cssDaygridBorderRadius = bindVariableFloat('--calendar_daygrid_border-radius', 'pt');
  const cssDaygridRowBackground = bindVariable('--calendar_row_background-color');
  const cssDaygridWeekendBackground = bindVariable('--calendar_row-weekend_background-color');

  const tabularNumbers = bindVariable(
    '--calendar_day-of-month_font-variant-numeric',
    enabled => enabled ? 'tabular-nums' : 'normal',
    value => value === 'tabular-nums'
  );
  const weekdayFormat = bindVariable('--calendar_day-of-week_format');
  const weekdayCaps = bindVariable(
    '--calendar_day-of-week_text-transform',
    enabled => enabled ? 'uppercase' : 'none',
    value => value === 'uppercase'
  );
  const weekdayFormats = [
    { value: 'long', text: 'Monday' },
    { value: 'short', text: 'Mon' },
  ];
  const monthAlignment = bindVariable('--calendar_month_text-align');
  const yearAlignment = bindVariable('--calendar_year_text-align');
  const headingAlignments = [
    { value: 'left', text: 'Left' },
    { value: 'center', text: 'Center' },
    { value: 'right', text: 'Right' },
  ];
  const monthImages = useMonthImages();
  const monthDisplays = [
    { value: 'text', text: 'Text' },
    { value: 'image', text: 'Image' },
  ];
  const yearLayer = bindVariable('--calendar_year_layer');
  const yearLayers = [
    { value: 'above', text: 'Above image' },
    { value: 'overlay', text: 'On image' },
  ];
  const yearOnImage = computed(() => monthImages.mode === 'image' && yearLayer.value === 'overlay');
  const yearEdge = bindVariable('--calendar_year_overlay-edge');
  const yearEdges = [
    { value: 'top', text: 'Top' },
    { value: 'bottom', text: 'Bottom' },
  ];
  const yearInset = bindVariableFloat('--calendar_year_overlay-inset', 'pt');
  const yearShadow = bindVariable(
    '--calendar_year_overlay-shadow',
    enabled => enabled ? '0 1pt 2pt rgb(0 0 0 / 0.45), 0 0 12pt rgb(0 0 0 / 0.35)' : 'none',
    value => Boolean(value) && value !== 'none'
  );
  const yearMonthGap = bindVariableFloat('--calendar_year_padding-bottom', 'pt');
  const dayLabelGap = bindVariableFloat('--calendar_day-label-gap', 'pt');
  const cssDayMonthVisible = bindVariable(
    '--calendar_day-of-month_display',
    (value) => value ? 'inline' : 'none',
    (value) => value !== 'none'
  )
  const cssDayWeekVisible = bindVariable(
    '--calendar_day-of-week_display',
    (value) => value ? 'inline' : 'none',
    (value) => value !== 'none'
  )

</script>

<template>
  <div ref="printPage" class="hidden print:block m-0 p-0">
    <CalendarPage
      :disabled="!isPrinting"
      class="h-[18in] w-[12in]"
    />
  </div>
  <PdfPreviewDialog :pdf="pdfPreview" @close="pdfPreview = null" />
  <AppToaster />
  <SidebarDials
    v-if="SidebarDials"
    @width="sidebarWidth = $event"
    @wall-preview="settings.wallPreview = $event"
  />
  <SidebarProvider :class="cn($style.SidebarProvider, 'print:hidden')">
    <SidebarInset :style="settings.wallPreview.transition" class="h-svh min-w-0 overflow-hidden">
      <div role="group" aria-label="Calendar view" class="absolute left-1/2 top-4 z-10 grid w-max grid-cols-2 -translate-x-1/2 rounded-full border bg-white p-1 shadow-lg">
        <span
          aria-hidden="true"
          class="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-zinc-900 motion-safe:transition-transform motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]"
          :class="{ 'translate-x-full': view === 'wall' }"
        />
        <button
          v-for="option in views"
          :key="option.id"
          type="button"
          :aria-pressed="view === option.id"
          class="relative flex h-8 items-center justify-center whitespace-nowrap rounded-full px-3 max-[350px]:px-1 text-xs font-medium text-muted-foreground focus-visible:ring-2 aria-pressed:text-white motion-safe:transition-colors motion-safe:duration-150"
          @click="view = option.id"
        >
          {{ option.label }}
        </button>
      </div>
      <SidebarTrigger class="absolute right-2 top-4 z-10 size-10 rounded-full border bg-white shadow-md min-[769px]:hidden" />
      <WallPreview
        :paper="settings.wallPreview.paper"
        :calendar-size="settings.wallPreview.calendarSize"
        :background="settings.wallPreview.background"
        :class="[$style.Scene, view !== 'wall' && $style.WallHidden]"
        :inert="view !== 'wall'"
      />
      <CalendarCanvas
        :class="[$style.Scene, view !== 'calendar' && $style.CalendarHidden]"
        :inert="view !== 'calendar'"
      />
    </SidebarInset>
    <Sidebar
      side="right"
      class="inspector-theme print:hidden"
    >
      <SidebarHeader class="flex-row items-center justify-between border-b bg-background px-4 py-3">
        <BrandBadge />
        <SidebarTrigger class="min-[769px]:hidden" />
        <div class="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            class="h-8 gap-2 rounded-md px-3 text-xs"
            :disabled="exporting"
            :aria-busy="exporting"
            @click="exportPdf"
          >
            <LoaderCircle v-if="exporting" class="size-3.5 animate-spin" aria-hidden="true" />
            <FileDown v-else class="size-3.5" aria-hidden="true" />
            {{ exporting ? 'Creating…' : 'PDF' }}
            <span class="sr-only">preview</span>
          </Button>
          <Button size="sm" class="h-8 gap-2 rounded-md px-3 text-xs" @click="printCalendar">
            <Printer class="size-3.5" aria-hidden="true" />
            Print
          </Button>
        </div>
      </SidebarHeader>
      <SidebarContent class="gap-0 bg-background">
        <MonthSelectorSidebarGroup />
        <AccordionRoot type="multiple" :default-value="['background']">
          <InspectorSection value="import" title="Import calendars" :icon="FileUp">
            <ImportICSSidebarGroup />
          </InspectorSection>
          <InspectorSection value="events" title="Event display" :icon="List">
            <div class="min-w-0">
              <fieldset class="grid min-w-0 gap-3">
                <legend class="mb-3 text-sm font-semibold">Layout &amp; time</legend>
                <EventTextChoice
                  v-model="eventAlignment"
                  label="Alignment"
                  name="event-alignment"
                  :options="alignments"
                />
                <Slider v-model="eventPadding" label="Extra padding" :min="0" :max="96" />
                <EventTextChoice
                  v-model="calendarStore.timeFormat"
                  label="Time display"
                  name="event-time-format"
                  :options="timeFormats"
                />
              </fieldset>
            </div>
            <div class="mt-1.5 border-t border-sidebar-border pt-4">
              <fieldset class="grid min-w-0 gap-3">
                <legend class="mb-3 text-sm font-semibold">Multi-day events</legend>
                <EventTextChoice
                  v-model="calendarStore.multiDayDisplay"
                  label="Display style"
                  name="multi-day-display"
                  :options="multiDayOptions"
                />
                <EventTextChoice
                  v-if="calendarStore.multiDayDisplay === 'line'"
                  v-model="calendarStore.lineTexture"
                  label="Arrow texture"
                  name="line-texture"
                  :options="lineTextures"
                />
              </fieldset>
            </div>
            <div class="mt-1.5 border-t border-sidebar-border pt-4">
              <fieldset class="grid min-w-0 gap-3">
                <legend class="mb-3 text-sm font-semibold">Standard events</legend>
                <FontEditor prefix="calendar_content" />
              </fieldset>
            </div>
            <div class="mt-1.5 border-t border-sidebar-border pt-4">
              <fieldset class="grid min-w-0 gap-3">
                <legend class="mb-3 text-sm font-semibold">Important events</legend>
                <FontEditor prefix="calendar_content-highlight" />
              </fieldset>
            </div>
          </InspectorSection>
          <h2 class="border-t bg-muted px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Design</h2>
          <StylePresets />
          <InspectorSection value="heading" title="Month &amp; year" :icon="Type">
            <Slider v-if="!yearOnImage" v-model="yearMonthGap" label="Space between year and month" :min="-24" :max="48" />
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Month</legend>
              <EventTextChoice v-model="monthImages.mode" class="mb-2" label="Show as" name="month-display" :options="monthDisplays" />
              <EventTextChoice v-model="monthAlignment" class="mb-2" label="Alignment" name="month-alignment" :options="headingAlignments" />
              <FontEditor v-if="monthImages.mode === 'text'" prefix="calendar_month" />
              <MonthImageSidebarGroup v-else />
            </fieldset>
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Year</legend>
              <template v-if="monthImages.mode === 'image'">
                <EventTextChoice v-model="yearLayer" class="mb-2" label="Position" name="year-layer" :options="yearLayers" />
                <template v-if="yearLayer === 'overlay'">
                  <EventTextChoice v-model="yearEdge" class="mb-2" label="Edge" name="year-edge" :options="yearEdges" />
                  <Slider v-model="yearInset" label="Distance from edge" :min="0" :max="96" />
                  <label class="mb-2 flex cursor-pointer items-center gap-2 text-xs">
                    <input v-model="yearShadow" type="checkbox" class="size-4 accent-primary" />
                    Shadow behind text
                  </label>
                </template>
              </template>
              <EventTextChoice v-model="yearAlignment" class="mb-2" label="Alignment" name="year-alignment" :options="headingAlignments" />
              <FontEditor prefix="calendar_year" />
            </fieldset>
          </InspectorSection>
          <InspectorSection value="background" title="Page background" :icon="PaintBucket">
            <div class="flex items-center justify-between text-xs font-medium">
              Pattern
              <Select v-model="cssPagePattern">
                <SelectTrigger aria-label="Pattern" class="h-8 w-[55%] bg-background text-xs shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem
                      v-for="pattern of PagePatternOptions"
                      :key="pattern.value"
                      :value="pattern.value"
                    >
                      {{ pattern.label }}
                    </SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <ColorField v-model="cssPageColorA" label="Primary" />
            <ColorField v-model="cssPageColorB" label="Secondary" />
            <ColorField v-model="cssPageColorC" label="Tertiary" />
            <Slider v-model="cssPagePatternSize" label="Pattern size" :min="1" :max="100" />
          </InspectorSection>
          <InspectorSection value="padding" title="Page padding" :icon="Scaling">
            <div class="grid grid-cols-2 gap-x-5 gap-y-2">
              <Slider v-model="cssPagePaddingTop" label="Top" :min="1" :max="96" />
              <Slider v-model="cssPagePaddingRight" label="Right" :min="1" :max="96" />
              <Slider v-model="cssPagePaddingBottom" label="Bottom" :min="1" :max="96" />
              <Slider v-model="cssPagePaddingLeft" label="Left" :min="1" :max="96" />
            </div>
          </InspectorSection>
          <InspectorSection value="grid" title="Day grid" :icon="Grid2X2">
            <ColorField v-model="cssDaygridRowBackground" label="Weekdays" />
            <ColorField v-model="cssDaygridWeekendBackground" label="Weekends" />
          </InspectorSection>
          <InspectorSection value="border" title="Border" :icon="Square">
            <ColorField v-model="cssDaygridBorderColor" label="Color" />
            <div class="grid grid-cols-2 gap-5">
              <Slider v-model="cssDaygridBorderWidth" label="Width" :min="0" :max="25" />
              <Slider v-model="cssDaygridBorderRadius" label="Radius" :min="0" :max="25" />
            </div>
          </InspectorSection>
          <InspectorSection value="days" title="Days of the week" :icon="CalendarDays">
            <Slider
              v-if="cssDayMonthVisible && cssDayWeekVisible"
              v-model="dayLabelGap"
              label="Space between number and weekday"
              :min="0"
              :max="48"
            />
            <DayLabelEditor
              v-model="cssDayMonthVisible"
              title="Day numbers"
              prefix="calendar_day-of-month"
            >
              <label class="mb-2 flex cursor-pointer items-center gap-2 text-xs">
                <input v-model="tabularNumbers" type="checkbox" class="size-4 accent-primary" />
                Tabular numbers
              </label>
            </DayLabelEditor>
            <DayLabelEditor
              v-model="cssDayWeekVisible"
              title="Weekday names"
              prefix="calendar_day-of-week"
            >
              <EventTextChoice
                v-model="weekdayFormat"
                class="mb-2"
                label="Name format"
                name="weekday-format"
                :options="weekdayFormats"
              />
              <label class="mb-2 flex cursor-pointer items-center gap-2 text-xs">
                <input v-model="weekdayCaps" type="checkbox" class="size-4 accent-primary" />
                All caps
              </label>
            </DayLabelEditor>
          </InspectorSection>
        </AccordionRoot>
      </SidebarContent>
      <SidebarFooter class="p-0">
        <BetaWarningSidebarGroup />
      </SidebarFooter>
    </Sidebar>
  </SidebarProvider>
</template>

<style module>
.SidebarProvider {
  --sidebar-width: v-bind("sidebarWidth + 'rem'") !important;
}


.Scene {
  position: absolute;
  inset: 0;
  transform-origin: center 46%;
  transition-property: opacity, transform;
  transition-duration: calc(var(--view-duration, 250ms) * 0.8), var(--view-duration, 250ms);
  transition-timing-function: ease-out, var(--view-easing, cubic-bezier(0.23, 1, 0.32, 1));
}
.CalendarHidden, .WallHidden {
  opacity: 0;
  pointer-events: none;
}
.CalendarHidden { transform: scale(0.94); }
.WallHidden { transform: scale(1.06); }

@media (prefers-reduced-motion: reduce) {
  .Scene { transition: none; transform: none; }
}
</style>
