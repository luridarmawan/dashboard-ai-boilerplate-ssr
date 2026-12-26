<script lang="ts">
import { jsonLd } from '@core/contracts';
import { page } from '$app/state';
import Csrf from '$lib/components/Csrf.svelte';
import Icon from '$lib/components/Icon.svelte';
import Img from '$lib/components/Img.svelte';
import { Button } from '$lib/components/ui';
import { useLocale, useT } from '$lib/i18n';

/**
 * One product, with its per-page SEO (title, description, canonical, Open Graph, JSON-LD — R-4).
 * Shared by `/product/[slug]` and by the 404 handler `/resolve` when a root URL names a product
 * (F-11): the same markup, only the canonical URL and the breadcrumb differ.
 */
interface Product {
  slug: string;
  name: string;
  summary: string | null;
  description: string | null;
  price: number;
  currency: string;
  imageUrl: string | null;
  featured: boolean;
}
let {
  product,
  brand,
  url,
  crumbs = [],
}: {
  product: Product;
  brand: string;
  /** The canonical, absolute URL of this rendering. */
  url: string;
  /** Extra breadcrumb entries between the brand and the product (e.g. its category). */
  crumbs?: { href: string; label: string }[];
} = $props();
const t = useT();
const locale = useLocale();
const p = $derived(product);
const money = (n: number, cur: string) =>
  new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', {
    style: 'currency',
    currency: cur,
    maximumFractionDigits: 0,
  }).format(n);
const desc = $derived(p.summary ?? p.name);
const ld = $derived(
  jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: desc,
    url,
    brand: { '@type': 'Brand', name: brand },
    offers: {
      '@type': 'Offer',
      price: p.price,
      priceCurrency: p.currency,
      availability: 'https://schema.org/InStock',
      url,
    },
  }),
);
</script>

<svelte:head>
  <title>{p.name} — {brand}</title>
  <meta name="description" content={desc} />
  <link rel="canonical" href={url} />
  <meta property="og:type" content="product" />
  <meta property="og:title" content={`${p.name} — ${brand}`} />
  <meta property="og:description" content={desc} />
  <meta property="og:url" content={url} />
  {@html `<script type="application/ld+json">${ld}</script>`}
</svelte:head>

<article class="mx-auto grid max-w-6xl gap-12 px-4 py-12 md:grid-cols-2 md:items-start">
  <div class="relative aspect-[4/5] w-full overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/30 via-primary/10 to-accent shadow-sm">
    {#if p.imageUrl}
      <!-- The one image above the fold here: `priority` keeps it eager and asks to be fetched
           early, because `loading="lazy"` on the LCP element delays the very thing the page is
           judged on (PRD §8). Every other image in this module is lazy by default. -->
      <Img src={p.imageUrl} alt={p.name} priority width={800} height={1000} class="h-full w-full object-cover" />
    {:else}
      <span class="absolute -bottom-10 -end-4 select-none text-[16rem] font-semibold leading-none text-primary/15" aria-hidden="true">{p.name.trim().charAt(0).toUpperCase()}</span>
    {/if}
    {#if p.featured}<span class="absolute start-4 top-4 rounded-full bg-background/90 px-3 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur">{t('example.products.badge')}</span>{/if}
  </div>
  <div class="md:sticky md:top-24">
    <nav class="text-sm text-muted-foreground" aria-label="Breadcrumb">
      <a href="/example" class="hover:text-foreground">{brand}</a>
      {#each crumbs as c (c.href)}
        <span aria-hidden="true">/</span> <a href={c.href} class="hover:text-foreground">{c.label}</a>
      {/each}
      <span aria-hidden="true">/</span> <a href="/example#products" class="hover:text-foreground">{t('example.products.title')}</a>
    </nav>
    <h1 class="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{p.name}</h1>
    {#if p.summary}<p class="mt-3 text-lg text-muted-foreground">{p.summary}</p>{/if}
    <div class="mt-6 flex flex-wrap items-baseline gap-x-2">
      <p class="text-3xl font-semibold tracking-tight" data-testid="price">{money(p.price, p.currency)}</p>
      <span class="text-sm text-muted-foreground">{t('example.products.per')}</span>
    </div>
    <ul class="mt-6 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
      <li class="flex items-center gap-2"><Icon name="clock" size={16} class="text-primary" />{t('example.trust.t3')}</li>
      <li class="flex items-center gap-2"><Icon name="sparkles" size={16} class="text-primary" />{t('example.trust.t1')}</li>
      <li class="flex items-center gap-2"><Icon name="shield" size={16} class="text-primary" />{t('example.trust.t2')}</li>
      <li class="flex items-center gap-2"><Icon name="check" size={16} class="text-primary" />{t('example.trust.t4')}</li>
    </ul>
    <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <!-- The demo cart (cart.ts): a plain form post, so it works without JavaScript. The CSRF
           token comes from the public layout's data, which every public page carries. -->
      <form method="POST" action="/cart?/add" class="contents">
        <Csrf token={String(page.data.csrf ?? '')} />
        <input type="hidden" name="slug" value={p.slug} />
        <Button type="submit" size="lg" class="w-full rounded-full px-6 sm:w-auto" data-testid="add-to-cart"><Icon name="cart" size={18} />{t('example.product.add_to_cart')}</Button>
      </form>
      <Button href="/example#contact" size="lg" variant="outline" class="w-full rounded-full px-6 sm:w-auto">{t('example.product.order')}<Icon name="arrow-right" class="rtl:rotate-180" size={18} /></Button>
      <Button href="/example#products" size="lg" variant="outline" class="w-full rounded-full px-6 sm:w-auto"><Icon name="arrow-left" size={16} />{t('example.product.back')}</Button>
    </div>
    {#if p.description}<div class="prose-sm mt-10 max-w-none whitespace-pre-line border-t pt-8 text-foreground/90">{p.description}</div>{/if}
  </div>
</article>
