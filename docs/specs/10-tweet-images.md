# Spec 10 — Image Attachments on Tweets (bonus "Image uploads")

## User stories
- As a user I can **attach one image** to a tweet, preview it in the composer, remove it before posting, and post.
- A tweet can be **text only, image only, or both**, but never empty.
- In any feed I see the image inside the tweet, and **tapping it opens it full size** (the same lightbox as profile photos).
- Deleting a tweet deletes its image file.

## Rules
- One image per tweet. Accepted: **JPEG, PNG, WebP**, at most **5 MB**. Pillow must decode the bytes; the extension and content type aren't trusted.
- Processing: EXIF orientation is applied, transparency flattened onto white, and the image scaled down so its **longest side is ≤ 1600 px**. There's **no crop** (the whole photo matters in a tweet) and no upscaling. It's stored as JPEG quality 85 under a random name.
- The stored **width and height** are returned, so clients reserve the exact space before the image loads (no layout shift).
- Text: trimmed, ≤ 280 code points. It may be empty only when an image is attached. A DB check constraint enforces "text or image".
- Deleting a tweet removes the image file **after the transaction commits**.
- The shared image pipeline (validate, orient, flatten, encode) lives in one module that both avatars and tweet images use.

## API
`POST /api/tweets/` accepts **JSON** `{text}` as before, or **multipart** with `text` (optional) + `image`.

| Case | Result |
|---|---|
| text and/or valid image | 201 `Tweet` |
| empty text and no image | 400 `{"text": ["Add some text or an image."]}` |
| invalid image (format, size, not an image) | 400 `{"image": [...]}` |
| text > 280 | 400 `{"text": [...]}` |

`Tweet` gains `image: {url, width, height} | null` (`url` is a relative `/media/tweets/…jpg`). It's read from the same row, so no extra queries.

## UI
- **Composer:** an "Add image" button (a file input limited to `image/jpeg,image/png,image/webp`). The selected image shows as a preview with a "Remove image" button. "Post" is enabled when there is non-blank text **or** an image, and the text is within 280. On success the box and the image both clear. Server errors (on `image` or `text`) show in the alert.
- **Tweet card:** if there's an image, it's rendered below the text with rounded corners, full width, `max-height` ~32rem and `object-cover`, plus `width`/`height` attributes for layout stability. Its `alt` is "Image attached by @username". The image is a button "View image" that opens the lightbox (rectangular, not circular).

## Acceptance criteria
- [ ] A multipart post with a 3000×1500 PNG returns `image.width == 1600`, `image.height == 800`.
- [ ] A small image isn't upscaled; a GIF, a non-image and a file > 5 MB are rejected on `image`.
- [ ] An image-only tweet is accepted; an empty tweet without an image is rejected.
- [ ] Deleting the tweet deletes the file (after commit).
- [ ] UI: pick → preview → remove works; post with an image → it appears at the top with the image; tapping it opens the lightbox.
