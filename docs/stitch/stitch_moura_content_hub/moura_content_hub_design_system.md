---
name: "Moura Content Hub — Dark Glassmorphism Workbench"
description: "2026-grade dark glassmorphism analytics workbench for Rafael Moura Digital combining deep maritime teal (#0F1B1F / #234048 / #3E7788), restrained amber (#D77E36), and Geist Sans + Geist Mono."
---

## Overview

Moura Content Hub is a calm, authoritative, 2026-grade dark glassmorphism workbench for UX/UI, WordPress, SEO, and GEO intelligence. Depth comes from translucent glass containers (`backdrop-filter: blur(20px) saturate(140%)`) layered over a deep maritime teal mesh canvas, while dense data tables, charts, forms, and editors sit on crisp solid dark panels (`rgba(15, 27, 31, 0.72)`).

## Colors

```yaml
colors:
  primary: "#234048"
  on-primary: "#F4F7F6"
  teal-shallow: "#3E7788"
  teal-deep: "#0F1B1F"
  teal-mid: "#1A2E36"
  accent: "#D77E36"
  on-accent: "#141A1C"
  accent-light: "#E8924A"
  accent-text: "#F0A868"
  surface: "#0F1B1F"
  on-surface: "#F4F7F6"
  on-surface-variant: "#A8B5B3"
  surface-panel: "#111E23"
  outline: "#3E7788"
  outline-subtle: "#263B42"
```

## Typography

Geist Sans (`Geist`, fallback `Plus Jakarta Sans`, `Inter`) is used for all UI text, page titles, headings, and the brand wordmark. No serif font is used anywhere. Headings use weight 400–500 (never above 600) with tight tracking (`-0.02em`). All numbers use `tabular-nums`. Geist Mono is reserved exclusively for URLs, slugs, regular expressions, and GA4 event names.

```yaml
typography:
  display-lg:
    fontFamily: "Geist"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 38px
    letterSpacing: -0.64px
  display-lg-mobile:
    fontFamily: "Geist"
    fontSize: 26px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Geist"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 30px
    letterSpacing: -0.48px
  headline-md:
    fontFamily: "Geist"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: -0.36px
  title-md:
    fontFamily: "Geist"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: -0.2px
  title-sm:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  kpi-lg:
    fontFamily: "Geist"
    fontSize: 30px
    fontWeight: 500
    lineHeight: 34px
    letterSpacing: -0.6px
    fontFeature: "'tnum' 1"
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

1440px desktop workbench with a fixed `248px` glass left sidebar, sticky `64px` glass top bar, 12-column grid with `24px` gaps, and `max-w-[1200px]` centered content container.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Depth is conveyed through translucent glass containers (`backdrop-filter: blur(20px) saturate(140%)`, max 8 blurred elements per frame) and neutral shadows (`0 8px 24px rgba(0,0,0,0.18)`), paired with solid data panels (`rgba(15,27,31,0.72)`). Zero neon, zero glow, zero colored box-shadows.

## Shapes

Glass cards use `20px` radius, solid data panels use `14px` radius, and buttons/pills use `9999px` (pill radius).

```yaml
rounded:
  sm: 8px
  DEFAULT: 14px
  md: 20px
  lg: 20px
  full: 9999px
```

## Motion & Micro-interaction

Subtle `150ms` ease-out transitions on interactive controls and tabs. No decorative loops or pulsing indicators.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

Brazilian Portuguese (`pt-BR`) throughout. Calm, authoritative, zero marketing fluff, no footer, and strict placeholder discipline for demo content.
