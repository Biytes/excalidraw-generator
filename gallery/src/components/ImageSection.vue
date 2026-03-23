<template>
  <section class="section">
    <h3
      class="section-title"
      :style="{ color: meta.color }"
      @click="collapsed = !collapsed"
    >
      <span class="section-toggle" :class="{ collapsed }">&#9660;</span>
      {{ meta.label }}
      <span class="section-count">({{ files.length }})</span>
    </h3>
    <div v-show="!collapsed" class="grid">
      <div
        v-for="(name, i) in files"
        :key="name"
        class="card"
        :style="{ animationDelay: `${i * 0.03}s` }"
        @click="$emit('preview', name)"
      >
        <img
          :src="`png/${name}.png`"
          :alt="name"
          loading="lazy"
          @error="e => e.target.style.opacity = '0.15'"
        />
        <div class="card-info">
          <div class="card-name">{{ name }}</div>
          <div class="card-actions">
            <button class="btn-icon" title="Download" @click.stop="download(name)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue';
import { getMeta } from '../data.js';

const props = defineProps({ groupKey: String, files: Array });
defineEmits(['preview']);

const meta = getMeta(props.groupKey);
const collapsed = ref(false);

function download(name) {
  const a = document.createElement('a');
  a.href = `png/${name}.png`;
  a.download = `${name}.png`;
  a.click();
}
</script>
