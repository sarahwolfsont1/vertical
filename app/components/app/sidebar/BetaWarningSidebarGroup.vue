<script setup>
  import { ref } from 'vue';
  import { cn } from '@/lib/utils';

  import { useCalendarStore } from '@/stores/calendarStore';
  import { useCssVariables } from '@/stores/cssVariableStore';

  import { RotateCcw } from 'lucide-vue-next';
  import { Button } from '@/components/ui/button';
  import { SidebarGroup } from '@/components/ui/sidebar';

  const calendarStore = useCalendarStore();
  const cssVariablesStore = useCssVariables();

  const showDanger = ref(false)
</script>

<template>
  <SidebarGroup :class="cn('text-xs bg-background border-t', showDanger ? 'bg-warning_muted text-warning_muted-fg border-t-warning' : '')">
    <Button
      size="sm"
      variant="ghost"
      class="h-8 justify-start gap-2 text-xs text-muted-foreground"
      :aria-expanded="showDanger"
      @click="showDanger = !showDanger"
    >
      <RotateCcw class="size-3.5" aria-hidden="true" />
      Reset options
    </Button>
    <div v-if="showDanger" class="flex flex-row justify-center space-x-2 my-1 border-t border-t-warning pt-2">
      <Button size="sm" variant="destructive" @click="cssVariablesStore.clearStore()">Reset Theme</Button>
      <Button size="sm" variant="destructive" @click="calendarStore.resetStore(true)">Reset Calendar</Button>
    </div>
  </SidebarGroup>
</template>
