<script setup>
import { computed, defineProps } from 'vue';
import { FontBoldIcon, FontItalicIcon } from '@radix-icons/vue';

import { useCssVariables } from '@/stores/cssVariableStore';
import { Input } from '@/components/ui/input';
import { NumberField, NumberFieldContent, NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput } from '@/components/ui/number-field';
import { Toggle } from '@/components/ui/toggle';
import Slider from "@/components/ui/slider/Slider.vue";

import FontFamilyPicker from './FontFamilyPicker.vue';

const props = defineProps({
  prefix: {
    type: String,
    required: true
  },
});

const { bindVariable } = useCssVariables();

const fontFamily = bindVariable( `--${props.prefix}_font-family`);
const fontColor  = bindVariable(`--${props.prefix}_color`);

const fontSize   = bindVariable(
  `--${props.prefix}_font-size`,
  (value) => `${value}pt`,
  (value) => parseFloat(value)
);

const fontWeight = bindVariable(
  `--${props.prefix}_font-weight`,
  (value) => value ? 'bold' : 'normal',
  (value) => value === 'bold'
);

const fontStyle = bindVariable(
  `--${props.prefix}_font-style`,
  (value) => value ? 'italic' : 'normal',
  (value) => value === 'italic'
);

const previewStyle = computed(() => ({ 
  fontWeight: `var(${fontWeight.cssProperty})`, 
  fontStyle:  `var(${fontStyle.cssProperty})`, 
  color:      `var(${fontColor.cssProperty})`,
}));
</script>

<template>
  <div class="flex flex-col space-y-2">
    <div class="flex">
      <FontFamilyPicker
        v-model="fontFamily"
        :style="previewStyle"
      />
    </div>
    <div class="flex items-center gap-2">
      <Input
        v-model="fontColor"
        type="color"
        class="w-12 shrink-0 cursor-pointer rounded-md bg-background p-1" aria-label="Font color"
      />
      <Toggle
        v-model:pressed="fontWeight"
        aria-label="Bold"
        class="w-8 p-1"
      >
        <FontBoldIcon />
      </Toggle>
      <Toggle
        v-model:pressed="fontStyle"
        aria-label="Italic"
        class="w-8 p-1"
      >
        <FontItalicIcon />
      </Toggle>
    </div>
    <Slider v-model="fontSize" label="Font size" :min="1" :max="Math.max(96, fontSize)">
      <template #value>
        <NumberField
          class="w-32"
          :model-value="fontSize"
          :min="1"
          @update:model-value="value => { if (Number.isFinite(value)) fontSize = value }"
        >
          <NumberFieldContent>
            <NumberFieldDecrement />
            <NumberFieldInput aria-label="Font size in points" class="h-8 pr-3" suffix="pt" />
            <NumberFieldIncrement />
          </NumberFieldContent>
        </NumberField>
      </template>
    </Slider>
  </div>
</template>
