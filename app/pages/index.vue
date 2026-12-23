<script>
  // calendar store is client-side only
  export const clientOnly = true;
</script>

<script setup>
  import { defineAsyncComponent, onMounted, onUnmounted, ref } from 'vue';
  import { cn } from '@/lib/utils';

  import { useCalendarStore } from '@/stores/calendarStore';
  import { useCssVariables } from '@/stores/cssVariableStore';

  import Slider from '@/components/ui/slider/Slider.vue';
  import { AccordionRoot } from 'radix-vue';
  import { CalendarDays, FileUp, Grid2X2, PaintBucket, Scaling, Type, List } from 'lucide-vue-next';
  import InspectorSection from '@/components/app/sidebar/InspectorSection.vue';
  import ColorField from '@/components/app/editor/ColorField.vue';
  import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
  import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

  import { BrandBadge } from '@/components/app';
  import { CalendarPage } from '@/components/app/calendar';

  import { PagePatternOptions } from '@/components/app/calendar/styles';
  import { FontEditor } from '@/components/app/editor';
  import { BetaWarningSidebarGroup, ImportICSSidebarGroup, MonthSelectorSidebarGroup } from '@/components/app/sidebar';
  import DayLabelEditor from '@/components/app/editor/DayLabelEditor.vue';

  const SidebarDials = import.meta.env.DEV
    ? defineAsyncComponent(() => import("@/components/app/sidebar/SidebarDials.vue"))
    : null;
  const sidebarWidth = ref(20);

  const calendarStore = useCalendarStore();
  const cssVariablesStore = useCssVariables();

  const { bindVariable, bindVariableFloat } = cssVariablesStore;

  const isPrinting = ref(true);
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
  <div class="hidden print:block m-0 p-0">
    <CalendarPage
      :disabled="!isPrinting"
      class="h-[18in] w-[12in]"
    />
  </div>
  <SidebarDials v-if="SidebarDials" @width="sidebarWidth = $event" />
  <SidebarProvider :class="cn($style.SidebarProvider, 'print:hidden')">
    <SidebarInset :class="cn($style.SidebarInset)">
      <CalendarPage
        interactive
        class="h=[18in] min-h-[18in] max-w-[12in] w-full mx-auto shadow-lg"
      />
    </SidebarInset>
    <Sidebar
      side="right"
      class="print:hidden"
    >
      <SidebarHeader class="flex flex-row-reverse items-start justify-between">
        <BrandBadge />
      </SidebarHeader>
      <SidebarContent class="gap-0">
        <MonthSelectorSidebarGroup />
        <AccordionRoot type="multiple" :default-value="['background', 'padding']">
          <InspectorSection value="import" title="Import calendars" :icon="FileUp">
            <ImportICSSidebarGroup />
          </InspectorSection>
          <InspectorSection value="events" title="Event text" :icon="List">
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Standard</legend>
              <FontEditor prefix="calendar_content" />
            </fieldset>
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Highlighted</legend>
              <FontEditor prefix="calendar_content-highlight" />
            </fieldset>
          </InspectorSection>
          <div aria-hidden="true" class="h-2 border-t border-sidebar-border bg-muted" />
          <InspectorSection value="heading" title="Month &amp; year" :icon="Type">
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Month</legend>
              <FontEditor prefix="calendar_month" />
            </fieldset>
            <fieldset class="min-w-0">
              <legend class="mb-2 text-xs font-medium">Year</legend>
              <FontEditor prefix="calendar_year" />
            </fieldset>
          </InspectorSection>
          <InspectorSection value="background" title="Page background" :icon="PaintBucket">
            <div class="flex items-center justify-between text-xs font-medium">
              Pattern
              <Select v-model="cssPagePattern">
                <SelectTrigger aria-label="Pattern" class="h-8 w-40 bg-background">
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
            <ColorField v-model="cssDaygridBorderColor" label="Border" />
            <div class="grid grid-cols-2 gap-5">
              <Slider v-model="cssDaygridBorderWidth" label="Width" :min="0" :max="25" />
              <Slider v-model="cssDaygridBorderRadius" label="Radius" :min="0" :max="25" />
            </div>
          </InspectorSection>
          <InspectorSection value="days" title="Days of the week" :icon="CalendarDays">
            <DayLabelEditor
              v-model="cssDayMonthVisible"
              title="Day numbers"
              prefix="calendar_day-of-month"
            />
            <DayLabelEditor
              v-model="cssDayWeekVisible"
              title="Weekday names"
              prefix="calendar_day-of-week"
            />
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

.SidebarInset {
    height: 100svh;
    overflow: auto;

    background: linear-gradient(45deg, rgba(0, 0, 0, 0.0980392) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.0980392) 75%, rgba(0, 0, 0, 0.0980392) 0), linear-gradient(45deg, rgba(0, 0, 0, 0.0980392) 25%, transparent 25%, transparent 75%, rgba(0, 0, 0, 0.0980392) 75%, rgba(0, 0, 0, 0.0980392) 0), white;
    background-repeat: repeat, repeat;
    background-position: 0px 0, 10px 10px;
    transform-origin: 0 0 0;
    background-origin: padding-box, padding-box;
    background-clip: border-box, border-box;
    background-size: 20px 20px, 20px 20px;
    box-shadow: none;
    text-shadow: none;
    transition: none;
    transform: scaleX(1) scaleY(1) scaleZ(1);
}
</style>
