<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";
	import { cn, type WithElementRef } from "$lib/utils.js";
	import type { ComponentProps } from "svelte";
	import type { HTMLAnchorAttributes } from "svelte/elements";
	import { Button as ButtonPrimitive } from "@ui-sdk/svelte/button";

	export const buttonVariants = tv({
		base: "focus-visible:ring-ring/40 rounded-md border border-transparent bg-clip-padding text-sm font-semibold tracking-[0.1px] focus-visible:ring-3 [&_svg:not([class*='size-'])]:size-4 inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors duration-100 ease-out outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-pending:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0",
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground hover:bg-primary-container dark:hover:bg-primary/85",
				outline: "border-input bg-card text-foreground hover:bg-surface-low",
				secondary: "bg-secondary text-secondary-foreground hover:bg-surface-high",
				teal: "bg-teal text-teal-foreground hover:brightness-95",
				ghost: "text-foreground hover:bg-surface-low",
				destructive: "border-destructive bg-card text-destructive hover:bg-destructive-container",
				link: "text-primary underline-offset-4 hover:underline px-1!",
			},
			size: {
				default: "h-11 gap-2 px-5",
				xs: "h-7 gap-1 rounded-sm px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
				sm: "h-11 gap-1.5 px-3.5 sm:h-9",
				lg: "h-12 gap-2 px-6 text-base",
				icon: "size-11",
				"icon-xs": "size-7 rounded-sm [&_svg:not([class*='size-'])]:size-3.5",
				"icon-sm": "size-9",
				"icon-lg": "size-12",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	});

	export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
	export type ButtonSize = VariantProps<typeof buttonVariants>["size"];

	export type ButtonProps = ComponentProps<typeof ButtonPrimitive> & {
		variant?: ButtonVariant;
		size?: ButtonSize;
		href?: string;
		target?: HTMLAnchorAttributes["target"];
		rel?: string;
	};
</script>

<script lang="ts">
	let {
		class: className,
		variant = "default",
		size = "default",
		href = undefined,
		target = undefined,
		rel = undefined,
		children,
		...restProps
	}: ButtonProps = $props();
</script>

{#if href}
	<ButtonPrimitive class={cn(buttonVariants({ variant, size }), className as string)} {...restProps}>
		{#snippet render({ props, state })}
			<a {...props} {href} {target} {rel}>{@render children?.(state)}</a>
		{/snippet}
	</ButtonPrimitive>
{:else}
	<ButtonPrimitive class={cn(buttonVariants({ variant, size }), className as string)} {children} {...restProps} />
{/if}
