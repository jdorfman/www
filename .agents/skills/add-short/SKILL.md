---
name: add-short
description: Add a new YouTube Short to the shorts carousel. New short becomes Slide 1, all other shorts shift down, a new dot is added. Use when user types /add-short followed by a YouTube URL.
---

# Add Short to Carousel

When user types `/add-short <URL>`, follow these steps exactly.

## Step 1: Extract Video ID

From the URL, extract the video ID:
- `youtube.com/watch?v=VIDEO_ID` → use VIDEO_ID
- `youtu.be/VIDEO_ID` → use VIDEO_ID
- `youtube.com/embed/VIDEO_ID` → use VIDEO_ID
- `youtube.com/shorts/VIDEO_ID` → use VIDEO_ID

## Step 2: Fetch Video Title

Use the YouTube oEmbed API to get the video title (no API key needed):

```
https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={VIDEO_ID}&format=json
```

Fetch this URL and extract the `title` field from the JSON response. Use this title for:
- The iframe `title` attribute
- The `<h3 class="video-card-title">` text

If the fetch fails, fall back to "Video" as the default title.

## Step 3: Read index.html

Read `index.html` and locate the shorts carousel:
- Find `<!-- Shorts Carousel -->` which marks the start of the carousel `<div>`
- Inside it, find `<div class="shorts-carousel-track">` containing `<article class="shorts-slide">` elements
- Find `<div class="shorts-dots">` containing `<button class="shorts-dot">` elements

Note the current number of slides and dots (they should match).

## Step 4: Insert New Short and Shift Existing Slides

Perform these changes:

1. **Convert Slide 1's `src` to `data-src`**: The first `<article class="shorts-slide">` uses `src` on its iframe (eager load). Change this `src` to `data-src` so it becomes lazy-loaded.

2. **Insert new short as Slide 1**: Insert a new `<article class="shorts-slide">` at the START of `<div class="shorts-carousel-track">`, immediately after the opening `<div class="shorts-carousel-track">` tag. The new slide uses `src` (not `data-src`) since it's the first visible slide.

3. **Add a new dot**: Add a new `<button class="shorts-dot" aria-label="Short N"></button>` at the END of `<div class="shorts-dots">`, where N is the new total number of slides.

The carousel JavaScript dynamically reads slides and dots from the DOM, so adding elements works automatically.

## Short Slide Template

**New slide (inserted as Slide 1):**
```html
                <article class="shorts-slide">
                  <div class="video-thumbnail video-thumbnail-9-16">
                    <iframe
                      src="https://www.youtube.com/embed/{VIDEO_ID}"
                      title="{TITLE}"
                      frameborder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowfullscreen>
                    </iframe>
                  </div>
                  <div class="video-info">
                    <span class="video-category">Shorts / Social</span>
                    <h3 class="video-card-title">{TITLE}</h3>
                  </div>
                </article>
```

## Example

Input: `/add-short https://www.youtube.com/shorts/abc123`

Before (5 slides, 5 dots):
- Slide 1: Short A (src)
- Slide 2: Short B (data-src)
- Slide 3: Short C (data-src)
- Slide 4: Short D (data-src)
- Slide 5: Short E (data-src)
- Dots: 5

After (6 slides, 6 dots):
- Slide 1: **NEW SHORT** (abc123, src)
- Slide 2: Short A (data-src — converted from src)
- Slide 3: Short B (data-src)
- Slide 4: Short C (data-src)
- Slide 5: Short D (data-src)
- Slide 6: Short E (data-src)
- Dots: 6

## Optional Title/Category Override

By default, the video title is fetched automatically from YouTube.

If user wants to override the title: `/add-short URL "My Custom Title"`
If user wants to override title and category: `/add-short URL "My Custom Title" "Category Name"`

User-provided values take precedence over the fetched YouTube title. Default category is "Shorts / Social".
