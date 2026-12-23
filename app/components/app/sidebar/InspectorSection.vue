<script setup>
import { AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger } from 'radix-vue';
import { ChevronRight } from 'lucide-vue-next';

defineProps({
  title: { type: String, required: true },
  icon: { type: Object, required: true },
  value: { type: String, required: true },
});
</script>

<template>
  <AccordionItem :value="value" class="border-t border-sidebar-border">
    <AccordionHeader>
      <AccordionTrigger class="group/section flex w-full items-center gap-2.5 px-4 py-3.5 text-left text-[13px] font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <component :is="icon" class="size-4 text-muted-foreground group-data-[state=open]/section:text-primary" aria-hidden="true" />
        {{ title }}
        <ChevronRight class="ml-auto size-4 text-muted-foreground group-data-[state=open]/section:rotate-90 motion-safe:transition-transform" aria-hidden="true" />
      </AccordionTrigger>
    </AccordionHeader>
    <AccordionContent>
      <div class="grid gap-2.5 px-4 pb-4">
        <slot />
      </div>
    </AccordionContent>
  </AccordionItem>
</template>
