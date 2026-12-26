<script>
  import Square from 'lucide-svelte/icons/square';
  import Layers from 'lucide-svelte/icons/layers';
  import Grid2x2 from 'lucide-svelte/icons/grid-2x2';
  import Images from 'lucide-svelte/icons/images';
  import Aperture from 'lucide-svelte/icons/aperture';
  import Blinds from 'lucide-svelte/icons/blinds';
  import GalleryHorizontal from 'lucide-svelte/icons/gallery-horizontal';
  import GalleryHorizontalEnd from 'lucide-svelte/icons/gallery-horizontal-end';
  import Fan from 'lucide-svelte/icons/fan';
  import Orbit from 'lucide-svelte/icons/orbit';
  import Cylinder from 'lucide-svelte/icons/cylinder';
  import Dna from 'lucide-svelte/icons/dna';
  import Copy from 'lucide-svelte/icons/copy';
  import SquareStack from 'lucide-svelte/icons/square-stack';
  import RotateCw from 'lucide-svelte/icons/rotate-cw';
  import Flower from 'lucide-svelte/icons/flower';
  import PanelsTopLeft from 'lucide-svelte/icons/panels-top-left';
  import Clapperboard from 'lucide-svelte/icons/clapperboard';
  import Columns3 from 'lucide-svelte/icons/columns-3';
  import Album from 'lucide-svelte/icons/album';
  import Captions from 'lucide-svelte/icons/captions';
  import TypeOutline from 'lucide-svelte/icons/type-outline';
  import GalleryThumbnails from 'lucide-svelte/icons/gallery-thumbnails';
  import Grid3x3 from 'lucide-svelte/icons/grid-3x3';
  import TextCursor from 'lucide-svelte/icons/text-cursor-input';
  import WrapText from 'lucide-svelte/icons/wrap-text';
  import AlignJustify from 'lucide-svelte/icons/align-justify';
  const icons = {
    headline: Captions,
    interleaf: AlignJustify,
    programme: TypeOutline,
    footnote: PanelsTopLeft,
    placard: TextCursor,
    sundial: RotateCw,
    eight: Dna,
    pendulum: Fan,
    rail: GalleryHorizontal,
    perimeter: Orbit,
    diagonal: PanelsTopLeft,
    corner: Copy,
    punch: Clapperboard,
    elbow: WrapText,
    bookmark: Album,
    cross: Grid3x3,
    salon: GalleryHorizontalEnd,
    quilt: Grid2x2,
    horizon: Columns3,
    atlas: Grid3x3,
    gate: Aperture,
    cadence: Images,
    layers: Layers,
    folio: Album,
    catalogue: PanelsTopLeft,
    specimen: TypeOutline,
    byline: Captions,
    proof: GalleryThumbnails,
    broadside: TextCursor,
    passage: PanelsTopLeft,
    mount: SquareStack,
    offset: Copy,
    accordion: Columns3,
    counter: GalleryHorizontalEnd,
    splice: PanelsTopLeft,
    stepshelf: Grid3x3,
    scrolls: AlignJustify,
    ribbon: GalleryHorizontal,
    mobile: Orbit,
    tunnel: SquareStack,
    dossier: Album,
    scatter: Fan,
    lightbox: Grid2x2,
    wordRoll: AlignJustify,
    splitType: TextCursor,
    typeLoop: WrapText,
    full: Square,
    overlay: Layers,
    columns: Grid2x2,
    sequence: Images,
    iris: Aperture,
    shutters: Blinds,
    carousel: GalleryHorizontal,
    gallery: GalleryHorizontalEnd,
    arc: GalleryThumbnails,
    fan: Fan,
    orbit: Orbit,
    drum: Cylinder,
    helix: Dna,
    deck: SquareStack,
    echo: Copy,
    spiral: RotateCw,
    bloom: Flower,
    pivot: PanelsTopLeft,
    shuffle: Clapperboard,
    domino: Grid3x3,
    weave: Columns3,
    poster: Album,
    ticker: Captions,
    chapter: TypeOutline,
  };

  export let family,
    size = 16;
</script>

<svelte:component
  this={icons[family]}
  {size}
  strokeWidth={1.65}
  aria-hidden="true"
/>
