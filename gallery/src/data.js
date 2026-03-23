import { ref, computed } from 'vue';

export const GROUP_META = {
  gantt: { label: 'Gantt', color: '#4dabf7' },
  mindmap: { label: 'Mindmap', color: '#69db7c' },
  flowchart: { label: 'Flowchart', color: '#f783ac' },
  timeline: { label: 'Timeline', color: '#63e6be' },
  milestone: { label: 'Milestone', color: '#a9e34b' },
  stepper: { label: 'Stepper', color: '#ffd43b' },
  barchart: { label: 'Barchart', color: '#ffa94d' },
  table: { label: 'Table', color: '#e599f7' },
  matrix: { label: 'Matrix', color: '#74c0fc' },
  cardgrid: { label: 'Cardgrid', color: '#ff8787' },
  profile: { label: 'Profile', color: '#66d9e8' },
  layered: { label: 'Layered', color: '#c0eb75' },
  theme: { label: 'Theme Variants', color: '#b197fc' },
};

export const allFiles = ref([]);
export const allGroups = ref({});
export const activeGroup = ref('all');
export const searchQuery = ref('');

export const visibleGroups = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    const terms = q.split(/\s+/);
    const matches = allFiles.value.filter(name =>
      terms.every(t => name.toLowerCase().includes(t))
    );
    return [{ key: 'search', files: matches }];
  }
  if (activeGroup.value === 'all') {
    return Object.entries(allGroups.value).map(([key, files]) => ({ key, files }));
  }
  const files = allGroups.value[activeGroup.value] || [];
  return [{ key: activeGroup.value, files }];
});

export const visibleFiles = computed(() =>
  visibleGroups.value.flatMap(g => g.files)
);

export function getMeta(key) {
  return GROUP_META[key] || { label: key, color: '#888' };
}

export async function loadData() {
  const embedded = document.getElementById('png-data');
  let data;
  if (embedded) {
    data = JSON.parse(embedded.textContent);
  } else {
    const res = await fetch('/api/files');
    data = await res.json();
  }
  allFiles.value = data.files;
  allGroups.value = data.groups;
}
