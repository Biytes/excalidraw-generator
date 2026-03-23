<template>
  <nav class="sidebar">
    <div class="sidebar-title">Gallery</div>
    <div class="search-box">
      <div class="search-wrap">
        <input
          ref="inputEl"
          class="search-input"
          type="text"
          placeholder="Search charts..."
          v-model="searchQuery"
          @focus="focused = true"
          @blur="focused = false"
        />
        <span v-show="!searchQuery && !focused" class="search-kbd">/</span>
        <button v-show="searchQuery" class="search-clear" @click="searchQuery = ''">&times;</button>
      </div>
    </div>
    <div
      class="sidebar-item"
      :class="{ active: activeGroup === 'all' && !searchQuery }"
      @click="select('all')"
    >
      <span>All Charts</span>
      <span class="sidebar-count">{{ allFiles.length }}</span>
    </div>
    <div
      v-for="([key, files]) in groupEntries"
      :key="key"
      class="sidebar-item"
      :class="{ active: activeGroup === key && !searchQuery }"
      @click="select(key)"
    >
      <span class="sidebar-dot" :style="{ background: getMeta(key).color }"></span>
      <span>{{ getMeta(key).label }}</span>
      <span class="sidebar-count">{{ files.length }}</span>
    </div>
  </nav>
</template>

<script setup>
import { computed, ref } from 'vue';
import { allFiles, allGroups, activeGroup, searchQuery, getMeta } from '../data.js';

const inputEl = ref(null);
const focused = ref(false);

const groupEntries = computed(() => Object.entries(allGroups.value));

function select(key) {
  searchQuery.value = '';
  activeGroup.value = key;
}

// Global `/` shortcut
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== inputEl.value) {
    e.preventDefault();
    inputEl.value?.focus();
  }
});
</script>
