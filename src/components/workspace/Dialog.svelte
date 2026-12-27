<script>
  import { lightDismiss } from '../../lib/light-dismiss.js';
  import { X } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  export let title;
  let node;
  const id = `dialog-${crypto.randomUUID()}`;
  export function showModal() {
    node.showModal();
  }
  export function close() {
    node.close();
  }
</script>

<dialog on:close use:lightDismiss bind:this={node} aria-labelledby={id}>
  <div class="dialog-heading">
    <h2 {id}>{title}</h2>
    <IconButton label="Close dialog" icon={X} onClick={close} />
  </div>
  <slot />
</dialog>
