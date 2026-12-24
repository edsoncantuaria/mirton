<script lang="ts">
  import type { FormStack } from "../form-stack.svelte";
  import FormModal from "./FormModal.svelte";

  let {
    stack,
    t,
  }: {
    stack: FormStack;
    t: (s: string) => string;
  } = $props();
</script>

{#each stack.items as item, index (item.id)}
  <FormModal
    title={item.spec.title}
    fields={item.spec.fields}
    initial={item.spec.initial}
    submitLabel={item.spec.submitLabel}
    {t}
    depth={index}
    inactive={index < stack.items.length - 1}
    onclose={() => stack.closeTop()}
    onchange={item.spec.onchange}
    onsubmit={async (values) => {
      await stack.submitTop(values);
    }}
  />
{/each}
