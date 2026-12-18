# Spec 09 — Profile Photos (avatars) and Photo Preview

## User stories
- As a user I can **upload a profile photo** from "Edit profile", **replace** it, or **remove** it (falling back to the initials placeholder).
- Everyone sees my photo wherever my avatar appears: tweets, profile, follower and following lists, search, suggestions, notifications and the account menu.
- On any profile I can **tap the photo to see it large** (Twitter-style preview), and close it again.

## Storage
- **Local filesystem** through Django's storage API (`MEDIA_ROOT`, a Docker volume in Compose). The files are served at `/media/` by Django in debug, and the Vite dev server proxies `/media` the same way it proxies `/api`.
- No cloud account is needed, so the Runbook stays zero-setup. Production would switch the default storage to S3 or compatible with `django-storages`, with no code changes, since only the storage setting changes.

## Processing (on upload)
- Accepted: **JPEG, PNG, WebP**, at most **2 MB**. Pillow must actually decode the file; the extension and the declared content type are not trusted.
- EXIF orientation is applied, transparency is flattened onto white, and the image is **center-cropped to a square**.
- Two renditions are stored, both as JPEG (quality 85):
  - **thumbnail 96×96**: tweets, lists, notifications and the menu (a few KB);
  - **large 800×800**: the profile header and the preview (sharp on high-DPI screens). Images smaller than 800 px are not upscaled.
- File names are random, which busts caches. Replacing or removing a photo deletes the old files.

## API
| Method & path | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `PUT /api/auth/me/avatar/` | ✔ | `multipart/form-data`, field `avatar` | 200 `Me` | 400 `{"avatar": [...]}` (missing, not an image, wrong format, > 2 MB); 401 |
| `DELETE /api/auth/me/avatar/` | ✔ | – | 200 `Me` (photo removed) | 401 |

Every user payload gains `avatar_url` and `avatar_large_url`: absolute paths (`/media/avatars/…jpg`), or `null` when there is no photo. That covers `Me`, `UserSummary` (tweets, notifications), `UserListItem` and `Profile`.

## UI
- **Avatar component:** shows the photo when `avatar_url` is set (`alt=""`, decorative, because the name is always shown next to it), otherwise the initials. A broken image falls back to the initials.
- **Edit profile:** a large avatar with a "Change photo" button (a file input limited to `image/jpeg,image/png,image/webp`). It shows a local preview while uploading, displays API errors, and offers "Remove photo" when a photo exists. The session user updates immediately, so the menu and composer reflect the change.
- **Preview (lightbox):** on a profile with a photo, the header avatar is a button "View profile photo". It opens a modal (`role="dialog"`, `aria-modal`, labelled "Profile photo") with the 800 px image over a dark backdrop.
  - It closes with the "Close" button, **Escape**, or a click on the backdrop. Focus moves into the dialog and returns to the avatar on close.
  - Without a photo, the avatar isn't clickable.

## Acceptance criteria
- [ ] Uploading a valid PNG returns `Me` with both URLs, and the large file is 800×800 (or the smaller square side), the thumbnail 96×96.
- [ ] A non-image file, a GIF, and a file over 2 MB are each rejected with an error on `avatar`.
- [ ] Replacing a photo deletes the old files; `DELETE` clears both URLs and deletes the files.
- [ ] Tweets, lists and profiles expose `avatar_url` with no extra queries.
- [ ] In the UI: upload → the photo appears in Edit profile and the menu; remove → back to initials.
- [ ] Clicking a profile photo opens the preview; Escape, the backdrop and the Close button each close it; there's no preview button without a photo.
