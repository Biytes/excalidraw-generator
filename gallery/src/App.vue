<template>
  <div class="app">
    <Sidebar />
    <main class="main" ref="mainEl">
      <div class="main-header">
        <h2>{{ title }}</h2>
        <span class="count">{{ visibleFiles.length }} charts</span>
      </div>
      <div v-if="visibleFiles.length === 0" class="no-result">
        No results for "<strong>{{ searchQuery }}</strong>"
      </div>
      <ImageSection
        v-for="g in visibleGroups"
        :key="g.key"
        :group-key="g.key"
        :files="g.files"
        @preview="openLightbox"
      />
    </main>
    <Lightbox ref="lightbox" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import Sidebar from './components/Sidebar.vue';
import ImageSection from './components/ImageSection.vue';
import Lightbox from './components/Lightbox.vue';
import { loadData, visibleGroups, visibleFiles, searchQuery, activeGroup, getMeta } from './data.js';

const lightbox = ref(null);
const mainEl = ref(null);

const title = computed(() => {
  if (searchQuery.value) return `Search: ${searchQuery.value}`;
  if (activeGroup.value === 'all') return 'All Charts';
  return getMeta(activeGroup.value).label;
});

function openLightbox(name) {
  lightbox.value?.open(name);
}

onMounted(() => loadData());
</script>
