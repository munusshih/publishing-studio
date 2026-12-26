<svg
  viewBox="0 0 154 94"
  role="img"
  aria-label="Social"
  xmlns="http://www.w3.org/2000/svg"
>
  <defs>
    <pattern id="fleck" width="9" height="11" patternUnits="userSpaceOnUse">
      <path fill="#85847b" d="M1 1h1v1H1zM5 7h1v1H5zM7 2h1v1H7zM2 9h1v1H2z" />
    </pattern>
  </defs>
  <g stroke="#121411" stroke-width="2.6">
    <path
      fill="#d6d6c9"
      d="M27 3Q10 3 5 17Q0 30 12 49L31 79Q38 90 53 90L126 89Q142 89 149 76Q156 63 141 40L127 15Q120 3 105 4Z"
    />
    <path
      fill="url(#fleck)"
      stroke="none"
      d="M27 3Q10 3 5 17Q0 30 12 49L31 79Q38 90 53 90L126 89Q142 89 149 76Q156 63 141 40L127 15Q120 3 105 4Z"
    />
    {#each ['S', 'O', 'C', 'I', 'A', 'L'] as letter, i}
      <g
        transform={'translate(' +
          (29 + 38 * (i % 3) + (i > 2 ? 20 : 0)) +
          ' ' +
          (i > 2 ? 63 : 30) +
          ')'}
      >
        <circle r="19" fill="none" />
        <text
          text-anchor="middle"
          y="9.5"
          font-family="Menlo,monospace"
          font-size="27"
          font-weight="500"
          stroke-width="1"
          fill="#161712"
        >
          {letter}
        </text>
      </g>
    {/each}
  </g>
</svg>

<style>
  svg {
    width: 65px;
    flex: none;
    height: 43px;
    margin-right: 11px;
  }
  @media (max-width: 800px) {
    svg {
      width: 48px;
      margin-right: 4px;
    }
  }
  @media (max-width: 540px) {
    svg {
      width: 43px;
      margin-right: 1px;
    }
  }
</style>
