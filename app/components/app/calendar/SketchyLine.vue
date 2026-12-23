<script setup>
defineProps({
  first: Boolean,
  end: String,
  flip: Boolean,
})
</script>

<template>
  <!-- The uneven stroke meets the center at each row boundary. -->
  <svg
    aria-hidden="true"
    viewBox="0 0 20 60"
    preserveAspectRatio="none"
    class="absolute bottom-0 w-full fill-current"
    :style="{ height: first ? 'calc(100% + var(--line-overlap))' : '100%', transform: flip ? 'scaleX(-1)' : undefined }"
  >
    <path d="M9 0 Q7.9 9 9.5 19 L9 16 Q10.8 32 9 42 L9.4 40 Q8.2 50 9 60 H11 Q10 51 11.3 42 L11 45 Q12.5 29 11 19 L11.5 21 Q9.8 9 11 0 Z" />
    <path opacity=".55" d="M8.5 6 Q7 19 10 29 Q8 18 8.5 6 M12 33 Q10 48 12 56 Q11.3 45 12 33" />
  </svg>
  <svg
    v-if="end"
    aria-hidden="true"
    viewBox="0 0 20 14"
    class="absolute bottom-0 w-full fill-current"
  >
    <path v-if="end === 'cap'" d="M5 12 Q9 11 15 12.5 L14 13.7 Q10 13 5 14 Z" />
    <path v-else d="M1 3 Q6 6 10 11 Q14 5 19 2 L18 5 Q14 8 10 14 Q5 10 1 3 M3 4 L9 10 L6 6 Z" />
  </svg>
</template>
