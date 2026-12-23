<script setup>
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SidebarGroup } from '@/components/ui/sidebar';

import { useCalendarStore, MonthOptions, YearOptions } from '@/stores/calendarStore';

const store = useCalendarStore();
</script>

<template>
  <SidebarGroup class="gap-2 px-4 py-4">
    <h2 class="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Calendar</h2>
    <div class="grid grid-cols-[1.5fr_1fr] gap-2">
      <Select
        :model-value="String(store.currentMonth)"
        @update:model-value="store.currentMonth = parseInt($event)"
      > 
        <SelectTrigger aria-label="Month" class="bg-muted shadow-none">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem
              v-for="month_opt in MonthOptions"
              :key="month_opt.value"
              :value="String(month_opt.value)"
            >
              {{ month_opt.label }}
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select
        :model-value="String(store.currentYear)"
        @update:model-value="store.currentYear = parseInt($event)"
      > 
        <SelectTrigger aria-label="Year" class="bg-muted shadow-none">
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem
              v-for="year_opt in YearOptions"
              :key="year_opt.value"
              :value="String(year_opt.value)"
            >
              {{ year_opt.label }}
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  </SidebarGroup>
</template>
