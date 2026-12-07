<script>
  import SlideThumbnail from './SlideThumbnail.svelte';
  import { Plus, Copy, ArrowUp, ArrowDown, Trash2 } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  export let publication;
  export let selected;
  export let resolveAsset;
  export let palettes;
  export let onSelect;
  export let onAction;
  function keyboard(e) {
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      onSelect(
        Math.max(
          0,
          Math.min(
            publication.slides.length - 1,
            selected + (e.key === 'ArrowUp' ? -1 : 1),
          ),
        ),
      );
    }
  }
</script>

<section class="slide-sidebar" aria-label="Slides">
  <div
    class="vertical-slides"
    role="group"
    aria-label="Carousel slides"
    on:keydown={keyboard}
  >
    {#each publication.slides as slide, i (slide.id)}<button
        class="sidebar-slide"
        aria-pressed={selected === i}
        aria-label={`Slide ${i + 1}: ${slide.headline || 'Untitled'}`}
        on:click={() => onSelect(i)}
      >
        <SlideThumbnail {publication} {slide} {resolveAsset} {palettes} /><span
          class="slide-number"
        >
          {String(i + 1).padStart(2, '0')}
        </span>
      </button>{/each}
  </div>
  <button class="new-slide-button" on:click={() => onAction('add')}>
    <Plus size={18} /><span>New slide</span>
  </button>
  <div class="slide-list-actions">
    <IconButton
      label="Duplicate slide"
      icon={Copy}
      onClick={() => onAction('duplicate')}
    /><IconButton
      label="Move slide earlier"
      icon={ArrowUp}
      disabled={selected === 0}
      onClick={() => onAction('earlier')}
    /><IconButton
      label="Move slide later"
      icon={ArrowDown}
      disabled={selected === publication.slides.length - 1}
      onClick={() => onAction('later')}
    /><IconButton
      label="Delete slide"
      icon={Trash2}
      disabled={publication.slides.length === 1}
      onClick={() => onAction('remove')}
    />
  </div>
</section>
