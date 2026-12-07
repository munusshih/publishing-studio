<script>
  import { ChevronLeft, ChevronRight } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  export let selected;
  export let count;
  export let onSelect;
</script>

<footer class="canvas-statusbar">
  <div class="page-navigation">
    <IconButton
      label="Previous slide"
      icon={ChevronLeft}
      disabled={selected === 0}
      onClick={() => onSelect(selected - 1)}
    /><span>{selected + 1} / {count}</span><IconButton
      label="Next slide"
      icon={ChevronRight}
      disabled={selected === count - 1}
      onClick={() => onSelect(selected + 1)}
    />
  </div>
  <span class="subtle">1080 × 1350</span>
</footer>
