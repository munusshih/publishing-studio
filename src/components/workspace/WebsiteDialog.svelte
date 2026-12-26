<script>
  import { onDestroy } from 'svelte';
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import { X } from 'lucide-svelte';
  import { durationOf } from '../../lib/layouts.js';
  export let onCapture;
  export let endpoint = '/api/studio?action=capture';
  let node,
    url = '',
    click = '',
    depth = 100,
    viewport = 'portrait',
    index,
    duration,
    recording = false,
    controller,
    error = '';
  export function open(i, slide, previous) {
    index = i;
    url = previous?.url || '';
    click = previous?.click || '';
    depth = previous?.depth ?? 100;
    viewport =
      previous?.viewport ||
      (slide.layout === 'rows' ||
      slide.layout === 'trio' ||
      (slide.layout === 'overlay' && i === 0) ||
      (slide.layout === 'inset' && i === 1)
        ? 'desktop'
        : 'portrait');
    duration = Math.min(12, durationOf(slide));
    error = '';
    node.showModal();
  }
  function cancel() {
    controller?.abort();
    node.close();
  }
  onDestroy(() => controller?.abort());
  async function submit() {
    error = '';
    try {
      const address = new URL(
        /^https?:\/\//i.test(url.trim()) ? url.trim() : 'https://' + url.trim(),
      );
      if (
        address.protocol !== 'https:' ||
        address.username ||
        address.password ||
        address.port
      )
        throw new Error('Use a public HTTPS address.');
      const website = {
        url: address.href,
        click: click.trim(),
        depth,
        viewport,
        duration,
      };
      recording = true;
      controller = new AbortController();
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(website),
      });
      if (!response.ok)
        throw new Error((await response.json()).error || 'Recording failed.');
      const blob = await response.blob();
      if (blob.type !== 'video/mp4')
        throw new Error('Use the local studio to record websites.');
      if (controller.signal.aborted) return;
      await onCapture(index, website, blob);
      node.close();
    } catch (e) {
      if (e.name !== 'AbortError') error = e.message;
    } finally {
      recording = false;
    }
  }
</script>

<dialog
  use:lightDismiss
  bind:this={node}
  on:cancel|preventDefault={cancel}
  aria-label="Website recording"
>
  <div class="dialog-heading">
    <h2>Record website</h2>
    <button class="icon-button" aria-label="Close website" on:click={cancel}>
      <X size={18} />
    </button>
  </div>
  <form on:submit|preventDefault={submit}>
    <fieldset disabled={recording}>
      <label class="field">
        Website address<input
          required
          maxlength="2048"
          placeholder="https://"
          bind:value={url}
        />
      </label>
      <div class="row">
        <label class="field">
          View<select bind:value={viewport}>
            <option value="portrait">Portrait (4:5)</option>
            <option value="desktop">Desktop (16:10)</option>
            <option value="mobile">Phone (9:16)</option>
          </select>
        </label>
        <label class="field">
          Scroll to {depth}%<input
            type="range"
            min="0"
            max="100"
            step="5"
            bind:value={depth}
          />
        </label>
      </div>
      <label class="field">
        Follow link (optional)<input
          maxlength="120"
          placeholder="Visible link text, such as Work"
          bind:value={click}
        />
      </label>
      <p>
        Record {duration} seconds from a public page. Links must stay on the same
        site. The clip includes its source URL.
      </p>
    </fieldset>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if recording}<progress></progress>
      <p role="status">Recording the page…</p>
      <button type="button" class="quiet" on:click={cancel}>Cancel</button>
    {:else}<footer>
        <button class="quiet" type="button" on:click={cancel}>
          Cancel
        </button><button type="submit">Preview website</button>
      </footer>{/if}
  </form>
</dialog>

<style>
  dialog {
    max-width: 440px;
    color: var(--ink);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .field {
    margin-bottom: 15px;
    font-size: 12px;
  }
  h2 {
    display: flex;
    gap: 9px;
    align-items: center;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  p {
    font-size: 12px;
    color: #5e615b;
    margin: 0 0 16px;
  }
  [role='alert'] {
    color: #962909;
  }
  progress {
    width: 100%;
    accent-color: var(--ink);
  }
  footer {
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }
</style>
