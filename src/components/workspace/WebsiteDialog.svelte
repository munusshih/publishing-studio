<script>
  import { onDestroy } from 'svelte';
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import { durationOf } from '../../lib/layouts.js';
  import { recordTab } from '../../lib/tab-recording.js';
  import WebsitePlan from './WebsitePlan.svelte';
  import X from 'lucide-svelte/icons/x';
  import Globe from 'lucide-svelte/icons/globe';
  import MousePointerClick from 'lucide-svelte/icons/mouse-pointer-click';
  import ArrowDown from 'lucide-svelte/icons/arrow-down';
  import CircleDot from 'lucide-svelte/icons/circle-dot';
  import ExternalLink from 'lucide-svelte/icons/external-link';
  import Refresh from 'lucide-svelte/icons/refresh-cw';
  import Check from 'lucide-svelte/icons/check';

  export let onCapture,
    automatic = true,
    endpoint = '/api/studio?action=capture';
  let node,
    index,
    url = '',
    viewport = 'desktop',
    duration = 6,
    click = '',
    depth = 100,
    manual = false,
    retake = false;
  let page,
    take,
    videoURL,
    controller,
    status = '',
    error = '',
    saving = false,
    canShare = false,
    upload;
  const ratios = { desktop: 1.6, portrait: 0.8, mobile: 0.5625 };
  function addressOf(value) {
    try {
      const u = new URL(
        /^https?:\/\//i.test(value.trim())
          ? value.trim()
          : 'https://' + value.trim(),
      );
      if (
        u.protocol === 'https:' &&
        !u.username &&
        !u.password &&
        !u.port &&
        u.hostname.includes('.')
      )
        return u;
    } catch {}
    return null;
  }
  $: address = addressOf(url);
  $: actions = [
    click ? 'Click “' + click + '”' : '',
    depth
      ? depth === 100
        ? 'Scroll to end'
        : 'Scroll ' + depth + '%'
      : !click
        ? 'Stay still'
        : '',
  ].filter(Boolean);
  export function open(i, slide, previous) {
    clear();
    index = i;
    retake = !!previous;
    url = previous?.url || '';
    viewport =
      previous?.viewport ||
      (['rows', 'trio'].includes(slide.layout) ||
      (slide.layout === 'overlay' && i === 0) ||
      (slide.layout === 'inset' && i === 1)
        ? 'desktop'
        : 'portrait');
    duration = Math.max(
      3,
      Math.min(12, Math.round(previous?.duration || durationOf(slide))),
    );
    depth = previous?.depth ?? 100;
    click = previous?.click || '';
    canShare = !!(
      navigator.mediaDevices?.getDisplayMedia &&
      window.MediaRecorder &&
      window.VideoEncoder
    );
    manual = !automatic || previous?.mode === 'tab';
    node.showModal();
  }
  function edit() {
    if (videoURL) URL.revokeObjectURL(videoURL);
    videoURL = take = null;
    error = '';
  }
  function clear() {
    controller?.abort();
    controller = null;
    status = '';
    page = null;
    edit();
  }
  function cancel() {
    if (!saving) {
      clear();
      node.close();
    }
  }
  onDestroy(clear);
  function changeView(next) {
    if (next === viewport) return;
    viewport = next;
    if (page) {
      page = null;
      run(true);
    }
  }
  function resetPage() {
    page = null;
    click = '';
    error = '';
  }
  async function run(inspect = false, file) {
    if (status || saving) return;
    if (!address) {
      error = 'Enter a public HTTPS address, such as https://example.org.';
      return;
    }
    error = '';
    const job = new AbortController();
    controller = job;
    const settings = {
      url: address.href,
      viewport,
      duration,
      click: manual ? '' : click.trim(),
      depth: manual ? 0 : depth,
      ...(manual ? { mode: 'tab' } : {}),
    };
    const progress = (value) => {
      if (!job.signal.aborted) status = value;
    };
    try {
      let blob;
      if (manual) {
        let result;
        if (file) {
          if (file.size > 200000000)
            throw Error('Use a recording under 200 MB.');
          progress('Preparing preview');
          const { convertVideo } = await import('../../lib/motion.js');
          result = await convertVideo(file);
        } else {
          progress('Choose a browser tab');
          result = await recordTab(duration, job.signal, progress);
        }
        blob = result.blob;
        settings.duration = result.duration;
      } else {
        progress(inspect ? 'Loading page' : 'Recording website');
        const response = await fetch(endpoint, {
          method: 'POST',
          signal: job.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...settings, inspect }),
        });
        if (!response.ok)
          throw Error(
            (await response.json()).error || 'Could not record this page.',
          );
        if (inspect) {
          const result = await response.json();
          if (!job.signal.aborted) page = result;
          return;
        }
        blob = await response.blob();
      }
      if (job.signal.aborted) return;
      if (blob.type !== 'video/mp4' || !blob.size)
        throw Error('The recording was empty. Try again.');
      take = { blob, settings };
      videoURL = URL.createObjectURL(blob);
    } catch (e) {
      if (!job.signal.aborted)
        error =
          e.name === 'NotAllowedError'
            ? 'Sharing was canceled or blocked. Choose a tab or upload a clip.'
            : e.message;
    } finally {
      if (controller === job) {
        controller = null;
        status = '';
      }
    }
  }
  async function keep() {
    if (!take || saving) return;
    saving = true;
    error = '';
    try {
      await onCapture(index, take.settings, take.blob);
      clear();
      node.close();
    } catch (e) {
      error = e.message;
    } finally {
      saving = false;
    }
  }
</script>

<dialog
  use:lightDismiss
  bind:this={node}
  on:cancel|preventDefault={cancel}
  aria-label="Website recording"
>
  <header>
    <h2>
      {take
        ? 'Review recording'
        : retake
          ? 'Re-record website'
          : 'Record website'}
    </h2>
    <button
      class="icon-button"
      disabled={saving}
      aria-label="Close website"
      on:click={cancel}
    >
      <X size={18} />
    </button>
  </header>
  {#if take}
    <div class="review">
      <video
        src={videoURL}
        controls
        autoplay
        muted
        loop
        playsinline
        aria-label="New recording"
      ></video>
    </div>
    <p>
      {address?.hostname} / {Number(take.settings.duration.toFixed(1))} s {#if retake}
        / Original kept until you replace it{/if}
    </p>
    <footer>
      <button class="quiet" disabled={saving} on:click={edit}>
        <Refresh size={15} />Try again
      </button>
      <button class="quiet" disabled={saving} on:click={cancel}>Cancel</button>
      <button disabled={saving} on:click={keep}>
        <Check size={15} />{saving
          ? 'Saving…'
          : retake
            ? 'Replace clip'
            : 'Use recording'}
      </button>
    </footer>
  {:else}
    <form on:submit|preventDefault={() => run()}>
      <fieldset disabled={!!status}>
        {#if automatic}
          <div
            class="modes segments"
            role="group"
            aria-label="Recording method"
          >
            {#each [false, true] as hand}
              <button
                type="button"
                aria-pressed={manual === hand}
                on:click={() => {
                  manual = hand;
                  error = '';
                }}
              >
                {#if hand}<MousePointerClick size={15} />Record a tab{:else}<Globe
                    size={15}
                  />Automatic{/if}
              </button>
            {/each}
          </div>
        {/if}
        <div class="address">
          <input
            aria-label="Website address"
            required
            maxlength="2048"
            placeholder="https://example.org"
            bind:value={url}
            on:input={resetPage}
            on:keydown={(e) => {
              if (e.key === 'Enter' && !manual) {
                e.preventDefault();
                run(true);
              }
            }}
          />
          {#if manual}
            <a
              href={address?.href}
              aria-disabled={!address}
              target="_blank"
              rel="noreferrer"
            >
              Open site<ExternalLink size={14} />
            </a>
          {:else}
            <button class="quiet" type="button" on:click={() => run(true)}>
              {page ? 'Reload' : 'Load page'}
            </button>
          {/if}
        </div>
        <div class="workspace">
          <div class="stage">
            {#if manual}
              <div class="instructions">
                <MousePointerClick size={32} strokeWidth={1.4} />
                {#if canShare}
                  <strong>Record your own clicks and scrolling</strong>
                  <ol>
                    <li>Open the website in another tab.</li>
                    <li>Choose <b>Share tab</b> here, then select that tab.</li>
                    <li>
                      Scroll or click for {duration} seconds. Return here to review.
                    </li>
                  </ol>
                {:else}
                  <strong>Use desktop Chrome to share a tab</strong>
                  <p>Or upload a screen recording to review it here.</p>
                {/if}
                <button
                  type="button"
                  class="quiet"
                  disabled={!address}
                  on:click={() => upload.click()}
                >
                  Upload recording
                </button>
                <input
                  bind:this={upload}
                  hidden
                  type="file"
                  accept="video/*"
                  on:change={(e) => {
                    const file = e.currentTarget.files[0];
                    e.currentTarget.value = '';
                    if (file) run(false, file);
                  }}
                />
              </div>
            {:else if page}
              <div class="shot" style:--ratio={ratios[viewport]}>
                <img src={page.image} alt="Website preview" />
                {#each page.links.filter((link) => link.visible) as link}
                  <button
                    class="hotspot"
                    type="button"
                    aria-label={'Click ' + link.label}
                    title={link.label}
                    aria-pressed={click === link.label}
                    style:left={link.x * 100 + '%'}
                    style:top={link.y * 100 + '%'}
                    style:width={link.w * 100 + '%'}
                    style:height={link.h * 100 + '%'}
                    on:click={() =>
                      (click = click === link.label ? '' : link.label)}
                  ></button>
                {/each}
              </div>
            {:else}
              <div class="instructions">
                <Globe size={36} strokeWidth={1.2} />
                <strong>Preview a public page</strong>
                <p>
                  Enter the address and choose Load page. Select a link in the
                  preview or just scroll.
                </p>
              </div>
            {/if}
          </div>
          <div class="plan">
            {#if !manual || canShare}
              <WebsitePlan
                {manual}
                {viewport}
                {page}
                bind:duration
                bind:click
                bind:depth
                {changeView}
              />
            {/if}
            {#if !manual}
              <div class="route" aria-label="Recording sequence">
                {#each actions as action, i}
                  <span>
                    {#if click && !i}<MousePointerClick
                        size={14}
                      />{:else if depth}<ArrowDown size={14} />{:else}<Globe
                        size={14}
                      />{/if}{action}
                  </span>
                {/each}
              </div>
            {:else}
              <p>
                Only the chosen tab is recorded. Audio is off. The first 12
                seconds of an uploaded clip are used.
              </p>
            {/if}
          </div>
        </div>
      </fieldset>
      <p>
        {manual
          ? 'Use an address without private tokens. The URL is saved with the clip.'
          : 'Public pages only. For sign-in or custom actions, use Record a tab.'}
      </p>
      <footer>
        {#if status}
          <div role="status"><progress></progress>{status}…</div>
        {/if}
        <button class="quiet" type="button" on:click={cancel}>Cancel</button>
        {#if !status && (!manual || canShare)}
          <button type="submit" disabled={!address}>
            <CircleDot size={15} />{manual
              ? 'Share tab'
              : 'Record ' + duration + ' s'}
          </button>
        {/if}
      </footer>
    </form>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</dialog>

<style>
  dialog {
    width: min(800px, calc(100vw - 24px));
    padding: 22px 24px;
  }
  header,
  footer,
  .address,
  .modes,
  button,
  a,
  .route span {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  header {
    justify-content: space-between;
    margin-bottom: 14px;
  }
  h2 {
    font-size: 17px;
  }
  fieldset {
    margin: 0;
    border: 0;
    padding: 0;
    min-width: 0;
  }
  .modes {
    width: 280px;
    max-width: 100%;
    margin: 0 0 16px;
    gap: 0;
  }
  button,
  a {
    font-size: 13px;
    justify-content: center;
    min-height: 36px;
    padding: 7px 13px;
  }
  .icon-button {
    padding: 0;
  }
  .modes button {
    white-space: nowrap;
    padding: 5px 14px;
  }
  .address input {
    border: 1px solid var(--edge);
    background: white;
    flex: 1;
    min-width: 0;
    border-radius: 4px;
    padding: 8px 10px;
    height: 38px;
  }
  .address a {
    color: inherit;
    text-decoration: none;
    border: 1px solid var(--edge);
    border-radius: 4px;
  }
  a[aria-disabled='true'] {
    color: var(--muted);
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(250px, 38%);
    margin-top: 16px;
    gap: 22px;
    align-items: stretch;
  }
  .stage,
  .review {
    display: grid;
    place-items: center;
    background: var(--surface);
    border: 1px solid var(--edge);
    border-radius: 4px;
    overflow: hidden;
  }
  .stage {
    min-height: 305px;
    padding: 14px;
  }
  .instructions {
    display: grid;
    justify-items: center;
    text-align: center;
    gap: 8px;
    max-width: 252px;
  }
  .instructions strong {
    margin-top: 7px;
    font-size: 14px;
  }
  ol {
    margin: 0 0 6px;
    text-align: left;
    padding: 0 0 0 20px;
  }
  li + li {
    margin-top: 6px;
  }
  p {
    margin: 13px 0 0;
    color: var(--muted);
    font-size: 12px;
  }
  .instructions p {
    margin: 0;
  }
  .shot {
    width: min(100%, calc(310px * var(--ratio)));
    aspect-ratio: var(--ratio);
    position: relative;
  }
  img {
    width: 100%;
    height: 100%;
    display: block;
  }
  .hotspot {
    position: absolute;
    transform: translate(-50%, -50%);
    min-width: 9px;
    min-height: 10px;
    background: none;
    padding: 0;
    border: 1px solid #2356bf;
    box-shadow: 0 0 0 1px white;
    border-radius: 1px;
  }
  .hotspot[aria-pressed='true'],
  .hotspot:hover {
    outline: 2px solid #2356bf;
    outline-offset: 1px;
  }
  .review video {
    display: block;
    width: 100%;
    height: min(52vh, 432px);
    object-fit: contain;
  }
  .route {
    margin-top: 12px;
    padding-top: 13px;
    display: grid;
    gap: 6px;
    border-top: 1px solid var(--line);
  }
  .route span {
    overflow-wrap: anywhere;
    font-size: 12px;
    color: var(--muted);
  }
  .route :global(svg) {
    flex: none;
  }
  footer {
    justify-content: flex-end;
    flex-wrap: wrap;
    border-top: 1px solid var(--line);
    padding-top: 16px;
    margin-top: 16px;
  }
  footer button:first-child:not(:only-child):nth-last-child(3) {
    margin-right: auto;
  }
  [role='status'] {
    margin-right: auto;
    display: flex;
    gap: 12px;
    align-items: center;
  }
  progress {
    accent-color: var(--ink);
    width: 84px;
  }
  [role='alert'] {
    color: #9d340b;
  }
  @media (max-width: 660px) {
    dialog {
      padding: 15px;
    }
    .workspace {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
    .stage {
      min-height: 142px;
      padding: 12px;
    }
    .shot {
      width: min(100%, calc(210px * var(--ratio)));
    }
    .modes {
      width: 100%;
    }
    .modes button {
      padding: 4px 8px;
      flex: 1;
    }
    footer button {
      padding-inline: 8px;
      font-size: 12px;
    }
  }
</style>
