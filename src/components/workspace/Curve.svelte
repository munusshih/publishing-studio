<script>
  export let shape;
  const curves = {
    smooth: 'M2 17 C18 17 11 3 28 3',
    glide: 'M2 17 C9 17 11 3 28 3',
    linear: 'M2 17 L28 3',
    steps: 'M2 17 H9 V12 H16 V7 H23 V3 H28',
    freeze: 'M2 10 H28',
    cuts: 'M2 17 H15 V3 H28',
    none: 'M2 14 L10 10 L16 12 L28 3',
  };
</script>

<svg width="27" height="18" viewBox="0 0 30 20" fill="none" aria-hidden="true">
  <path d="M2 3H28 M2 17H28" stroke="#e0e3dd" stroke-dasharray="2 2" />
  <path
    d={curves[shape] || curves.none}
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linejoin="round"
    stroke-linecap="round"
  />
</svg>
