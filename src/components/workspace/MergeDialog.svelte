<script>
  import { onMount } from 'svelte';
  import Dialog from './Dialog.svelte';
  export let plan, onApply, onClose;
  let modal,
    choices = [],
    working = false,
    error = '';
  $: remaining = plan.conflicts.length - choices.filter(Boolean).length;
  onMount(() => modal.showModal());

  async function apply() {
    if (remaining || working) return;
    working = true;
    error = '';
    try {
      await onApply(choices);
    } catch (e) {
      error =
        e?.name === 'QuotaExceededError'
          ? 'Browser storage is full. Free up space and retry. Your draft is unchanged.'
          : e?.message ||
            'Could not save the draft. Your edits are still open.';
    } finally {
      working = false;
    }
  }
</script>

<Dialog
  bind:this={modal}
  title="Review changes"
  on:close={onClose}
  locked={working}
>
  <div class="review">
    {#if plan.conflicts.length}
      <p>Choose which edits to keep. Everything else combines automatically.</p>
      {#each plan.conflicts as item, i}
        <fieldset disabled={working}>
          <legend>{item.name}</legend>
          <p class="original">Original <span>{item.base}</span></p>
          <div class="versions">
            {#each ['mine', 'team'] as side}
              <label class:chosen={choices[i] === side}>
                <strong>
                  <input
                    type="radio"
                    name={'change-' + i}
                    value={side}
                    checked={choices[i] === side}
                    on:change={() => (choices[i] = side)}
                  />
                  {side === 'mine' ? 'My draft' : 'Shared'}
                </strong>
                <span>
                  {#if /^#[a-f0-9]{6}$/i.test(item[side])}<i
                      style:background={item[side]}
                    ></i>{/if}{item[side]}
                </span>
              </label>
            {/each}
          </div>
        </fieldset>
      {/each}
    {:else}
      <p>Your edits fit together. No choices needed.</p>
      <dl>
        <dt>My draft</dt>
        <dd>{plan.mine}</dd>
        <dt>Shared</dt>
        <dd>{plan.team}</dd>
      </dl>
    {/if}
    <p class="note">
      {#if plan.conflicts.length}Your original draft stays in Projects.{/if}
      Use Save to Shared when you’re ready to share.
    </p>
    <footer>
      {#if error}<p role="alert">{error}</p>{/if}
      {#if plan.conflicts.length > 1}<small aria-live="polite">
          {remaining} left
        </small>{/if}
      <button class="quiet" disabled={working} on:click={() => modal.close()}>
        Cancel
      </button>
      <button disabled={remaining > 0 || working} on:click={apply}>
        {working ? 'Applying…' : 'Apply to draft'}
      </button>
    </footer>
  </div>
</Dialog>

<style>
  .review {
    display: grid;
    gap: 18px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  p,
  dl,
  dd,
  fieldset,
  legend,
  input {
    margin: 0;
    padding: 0;
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 20px;
  }
  dt,
  legend,
  strong {
    font-weight: 600;
  }
  fieldset {
    border: 0;
    min-width: 0;
  }
  legend {
    font-size: 14px;
  }
  .original,
  .note {
    color: var(--muted, #5a605c);
    font-size: 12px;
  }
  .original {
    margin: 4px 0 10px;
  }
  .original span {
    margin-left: 6px;
  }
  .versions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  label {
    display: block;
    cursor: pointer;
    border: 1px solid var(--edge);
    border-radius: var(--radius);
    padding: 12px;
  }
  label:hover,
  label:focus-within,
  .chosen {
    border-color: var(--ink);
  }
  .chosen {
    background: #edf4ef;
  }
  strong {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    margin-bottom: 6px;
  }
  input {
    accent-color: var(--ink);
    width: 14px;
    height: 14px;
  }
  span {
    white-space: pre-wrap;
  }
  i {
    display: inline-block;
    width: 1em;
    height: 1em;
    vertical-align: -0.14em;
    box-shadow: inset 0 0 0 1px #0002;
    margin-right: 5px;
  }
  footer {
    position: sticky;
    bottom: -20px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    background: var(--paper);
    padding: 12px 0 20px;
    margin: -12px 0 -20px;
  }
  footer p {
    width: 100%;
  }
  small {
    margin-right: auto;
    font-size: 12px;
  }
  @media (max-width: 480px) {
    .versions {
      grid-template-columns: minmax(0, 1fr);
    }
    footer button {
      padding-inline: 10px;
    }
  }
</style>
