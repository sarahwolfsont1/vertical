<script setup>
  import { computed, onUnmounted, ref, watch } from 'vue';
  import { Download, TriangleAlert } from 'lucide-vue-next';
  import { Button } from '@/components/ui/button';
  import { showToast } from '@/lib/toast';
  import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

  // Shows the server-rendered PDF before saving it.
  const props = defineProps({
    pdf: { type: Object, default: null }, // { blob, overflow, filename }
  });
  const emit = defineEmits(['close']);

  const src = ref(null);
  watch(() => props.pdf, pdf => {
    if (src.value) URL.revokeObjectURL(src.value);
    src.value = pdf ? URL.createObjectURL(pdf.blob) : null;
  }, { immediate: true });
  onUnmounted(() => { if (src.value) URL.revokeObjectURL(src.value); });

  // Points past the bottom margin, as inches with one decimal.
  const overflowInches = computed(() => {
    const points = props.pdf?.overflow ?? 0;
    return points >= 1 ? Math.max(0.1, Math.round(points / 7.2) / 10) : 0;
  });

  // Uses its own URL: closing the preview revokes the iframe's while the
  // download may still be reading it.
  function save() {
    const { blob, filename } = props.pdf;
    const href = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
    emit('close');
    showToast(`Downloaded ${filename}`);
  }

</script>

<template>
  <Dialog :open="!!pdf" @update:open="open => !open && emit('close')">
    <DialogContent class="inspector-theme flex w-auto max-w-[95vw] flex-col gap-4 p-5">
      <DialogHeader class="pr-8">
        <DialogTitle class="text-base">
          PDF preview
        </DialogTitle>
        <DialogDescription class="text-xs">
          One page, 12 × 18 in.
        </DialogDescription>
      </DialogHeader>
      <iframe
        v-if="src"
        :src="src + '#toolbar=0&view=Fit'"
        title="PDF preview"
        class="aspect-[2/3] h-[min(70vh,1000px)] max-w-full self-center rounded border bg-muted"
      />
      <p
        v-if="overflowInches"
        role="alert"
        class="flex max-w-[calc(min(70vh,1000px)*2/3)] gap-2 self-center rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900"
      >
        <TriangleAlert class="mt-px size-3.5 shrink-0" aria-hidden="true" />
        <span>
          The calendar runs {{ overflowInches }} in past the bottom margin, and anything
          past the edge of the sheet is cut off. Lower the month image's max height, or
          use less page padding.
        </span>
      </p>
      <DialogFooter class="gap-2">
        <Button variant="outline" size="sm" class="h-8 text-xs" @click="emit('close')">
          Close
        </Button>
        <Button size="sm" class="h-8 gap-2 text-xs" @click="save">
          <Download class="size-3.5" aria-hidden="true" />
          Download
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
