<template>
  <div class="lightbox" :class="{ open: isOpen }">
    <button class="lightbox-close" @click="close">&times;</button>
    <button class="lightbox-nav lightbox-prev" @click="nav(-1)">&#8249;</button>
    <button class="lightbox-nav lightbox-next" @click="nav(1)">&#8250;</button>

    <div
      class="lightbox-viewport"
      ref="vpEl"
      :class="{ dragging: isDragging, zoomed: zoom > 1 }"
      @mousedown="startDrag"
      @dblclick="toggleZoom"
    >
      <div class="lightbox-loading" :class="{ show: loading }">Loading...</div>
      <div class="lightbox-img-wrap" :style="wrapStyle">
        <img
          class="lightbox-img"
          :src="imgSrc"
          :style="{ opacity: imgLoaded ? 1 : 0 }"
          @load="imgLoaded = true; loading = false"
          @error="imgLoaded = true; loading = false"
        />
      </div>
    </div>

    <div class="lightbox-bar">
      <span class="lightbox-name">{{ currentName }}</span>
      <span class="lightbox-counter">{{ currentIndex + 1 }} / {{ files.length }}</span>
      <button class="lightbox-btn" @click="zoomStep(-1)">-</button>
      <span class="lightbox-zoom-level">{{ Math.round(zoom * 100) }}%</span>
      <button class="lightbox-btn" @click="zoomStep(1)">+</button>
      <button class="lightbox-btn" @click="resetView">Fit</button>
      <button class="lightbox-btn" @click="zoom = 3; panX = 0; panY = 0">1:1</button>
      <button class="lightbox-btn" @click="downloadCurrent">Download</button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { visibleFiles } from '../data.js';

const isOpen = ref(false);
const currentIndex = ref(0);
const zoom = ref(1);
const panX = ref(0);
const panY = ref(0);
const isDragging = ref(false);
const loading = ref(false);
const imgLoaded = ref(false);

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
let dragStartX, dragStartY, panStartX, panStartY;

const files = visibleFiles;
const currentName = computed(() => files.value[currentIndex.value] || '');
const imgSrc = computed(() => currentName.value ? `png/${currentName.value}.png` : '');
const wrapStyle = computed(() => ({
  transform: `translate(${panX.value}px, ${panY.value}px) scale(${zoom.value})`,
}));

function open(name) {
  const idx = files.value.indexOf(name);
  currentIndex.value = idx >= 0 ? idx : 0;
  loading.value = true;
  imgLoaded.value = false;
  resetView();
  isOpen.value = true;
  document.body.style.overflow = 'hidden';
}

function close() {
  isOpen.value = false;
  document.body.style.overflow = '';
  isDragging.value = false;
}

function nav(dir) {
  let next = currentIndex.value + dir;
  if (next < 0) next = files.value.length - 1;
  if (next >= files.value.length) next = 0;
  currentIndex.value = next;
  loading.value = true;
  imgLoaded.value = false;
  resetView();
}

function resetView() { zoom.value = 1; panX.value = 0; panY.value = 0; }

function zoomStep(dir) {
  const curIdx = ZOOM_STEPS.findIndex(s => s >= zoom.value - 0.01);
  const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, curIdx + dir));
  const nz = ZOOM_STEPS[nextIdx];
  panX.value = panX.value * (nz / zoom.value);
  panY.value = panY.value * (nz / zoom.value);
  zoom.value = nz;
}

function toggleZoom(e) {
  if (zoom.value > 1) { resetView(); return; }
  const rect = e.currentTarget.getBoundingClientRect();
  const mx = e.clientX - rect.left - rect.width / 2;
  const my = e.clientY - rect.top - rect.height / 2;
  zoom.value = 3;
  panX.value = -mx * 2;
  panY.value = -my * 2;
}

function startDrag(e) {
  if (zoom.value <= 1) return;
  isDragging.value = true;
  dragStartX = e.clientX; dragStartY = e.clientY;
  panStartX = panX.value; panStartY = panY.value;
  e.preventDefault();
}

function onMouseMove(e) {
  if (!isDragging.value) return;
  panX.value = panStartX + (e.clientX - dragStartX);
  panY.value = panStartY + (e.clientY - dragStartY);
}

function onMouseUp() { isDragging.value = false; }

function onKeydown(e) {
  if (!isOpen.value) return;
  switch (e.key) {
    case 'Escape': close(); break;
    case 'ArrowLeft': nav(-1); break;
    case 'ArrowRight': nav(1); break;
    case '+': case '=': zoomStep(1); e.preventDefault(); break;
    case '-': case '_': zoomStep(-1); e.preventDefault(); break;
    case '0': resetView(); e.preventDefault(); break;
    case '1': zoom.value = 3; panX.value = 0; panY.value = 0; e.preventDefault(); break;
  }
}

function downloadCurrent() {
  const a = document.createElement('a');
  a.href = imgSrc.value;
  a.download = `${currentName.value}.png`;
  a.click();
}

onMounted(() => {
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  document.addEventListener('keydown', onKeydown);
});
onUnmounted(() => {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
  document.removeEventListener('keydown', onKeydown);
});

defineExpose({ open });
</script>
