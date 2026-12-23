import { ref } from "vue";
import { defineStore } from "pinia";

export const useSettingsStore = defineStore('settingsStore', () => {
    const allowGoogle = ref(false);

    const recentFonts = ref([]);
    // Shared by every design, including builds where DialKit isn't mounted.
    const wallPreview = ref({});

    function rememberFont(family) {
        recentFonts.value = [family, ...recentFonts.value.filter(name => name !== family)].slice(0, 5);
    }

    return {
        allowGoogle,
        recentFonts,
        wallPreview,
        rememberFont
    }
}, {
    persist: true
})
