# KURSHA API

Express and MongoDB backend for the KURSHA site. It provides authentication, hierarchical categories, a file media library, blogs, creatives, videos, news, pages, and calendar events.

## Run it

1. Install dependencies with `npm install` from this directory.
2. Copy `.env.example` to `.env` and set `MONGO_URI`, a private `JWT_SECRET`, `FRONTEND_URL` to the single frontend origin, and the Cloudinary credentials.
3. Run `npm run dev`.

The server connects to MongoDB before it starts listening. Uploaded files are stored in Cloudinary; existing local uploads continue to use `/uploads/<filename>`.

To add the default news and article categories, sample categories, published content, and upcoming calendar events to MongoDB, run `npm run seed` from this directory. The seed script updates its sample records on reruns and does not delete existing data.
To add or update only the default categories without creating sample content or calendar events, run `npm run seed:categories` from this directory.

## API reference

Start the backend with `npm run dev`. The local base URL is `http://localhost:7000`. Request bodies are JSON except media uploads, which use `multipart/form-data`.

### Admin and authentication

Register a regular account, then promote its `role` to `admin` or `superadmin` in MongoDB to grant administrator access. Admins and superadmins can use admin-protected routes; only superadmins can use the superadmin-only route.

| Method | URL | Body |
| --- | --- | --- |
| POST | `http://localhost:7000/api/users/register` | JSON: `name`, `email`, `password` |
| POST | `http://localhost:7000/api/users/login` | JSON: `email`, `password`; response includes a token |
| POST | `http://localhost:7000/api/users/logout` | — |

For protected routes, send `Authorization: Bearer <token>` with the token returned by login. Admin-only requests require an admin or superadmin token.

### User profile

Requires a signed-in user's bearer token.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/users/profile` | — |
| PUT | `http://localhost:7000/api/users/profile` | JSON: profile fields to update, such as `name` |

### User management

Requires an admin bearer token, except the superadmin-only listing endpoint.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/users/user` | — |
| GET | `http://localhost:7000/api/users/getUsers` | — |
| GET | `http://localhost:7000/api/users/superadmin/getUsers` | — |
| POST | `http://localhost:7000/api/users/admin/users` | JSON: `name`, `email`, `password`, optional `role` (`user` or `admin`) |
| PUT | `http://localhost:7000/api/users/admin/users/:id` | JSON fields to update: `name`, `email`, `role`, or `password` |

Replace `:id` with the user's MongoDB ID. The managed-user routes do not currently expose a delete endpoint.

### Calendar

Only admins and superadmins can create, update, or delete events. Calendar GET is public and returns published events. Admins can optionally filter by status.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` | — |
| POST | `http://localhost:7000/api/calendar` | JSON: `title`, `startsAt`; optional `endsAt`, `description`, `location`, `category`, `status` |
| PATCH | `http://localhost:7000/api/calendar/:id` | JSON fields to update |
| PUT | `http://localhost:7000/api/calendar/:id` | JSON fields to update |
| DELETE | `http://localhost:7000/api/calendar/:id` | — |
| POST | `http://localhost:7000/api/calendar/:id/comments` | Signed-in user or admin; JSON: `message` (up to 1000 characters) |

Signed-in users and admins can comment on published calendar events. The frontend shows a Hindi month grid and event comments. It can show a browser notification when a published event starts; users must allow notifications and keep the Calendar page open. Background notifications after the browser is closed require a push-notification service.


### Categories

Create, update, and delete requests require an admin bearer token.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/categories` | —; optional query: `tree=true` |
| POST | `http://localhost:7000/api/categories` | JSON: `name`, optional `description`, `parentId`, `slug` |
| GET | `http://localhost:7000/api/categories/:id/subcategories` | — |
| POST | `http://localhost:7000/api/categories/:id/subcategories` | JSON: `name`, optional `description`, `slug` |
| PATCH | `http://localhost:7000/api/categories/:id` | JSON fields to update |
| PUT | `http://localhost:7000/api/categories/:id` | JSON fields to update |
| DELETE | `http://localhost:7000/api/categories/:id` | — |

### Content

Supported types are `blogs`, `creatives`, `videos`, `news`, `articles`, and `pages`. Content accepts `title`, `slug`, `summary`, `body`, `category`, `subcategory`, `coverMedia`, `media`, `videoUrl`, `tags`, `status` (`draft`, `published`, `archived`), and `featured`. Subcategories are stored separately and must belong to the selected top-level category. Publishing records `publishedAt` automatically. Only admins and superadmins can manage content or view drafts. Public and regular-user GET requests show published content.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/content/blogs` | —; optional query: `page`, `limit`, `category`, `subcategory`, `featured` |
| GET | `http://localhost:7000/api/content/creatives` | — |
| GET | `http://localhost:7000/api/content/videos` | — |
| POST | `http://localhost:7000/api/content/videos/:id/like` | Signed-in user; toggle like |
| POST | `http://localhost:7000/api/content/videos/:id/save` | Signed-in user; toggle saved status |
| GET | `http://localhost:7000/api/content/videos/:id/comments` | — |
| POST | `http://localhost:7000/api/content/videos/:id/comments` | Signed-in user; JSON: `message` (up to 1000 characters) |
| GET | `http://localhost:7000/api/content/news` | — |
| GET | `http://localhost:7000/api/content/articles` | —; optional query: `category`, `subcategory` |
| GET | `http://localhost:7000/api/content/pages` | — |
| GET | `http://localhost:7000/api/content/:type/:idOrSlug` | — |
| GET | `http://localhost:7000/api/content/admin/:type` | —; bearer token, optional query: `status` |
| POST | `http://localhost:7000/api/content/:type` | JSON content fields |
| PATCH | `http://localhost:7000/api/content/:type/:id` | JSON fields to update |
| PUT | `http://localhost:7000/api/content/:type/:id` | JSON fields to update |
| DELETE | `http://localhost:7000/api/content/:type/:id` | — |

Example `POST http://localhost:7000/api/content/blogs` body:

```json
{
  "title": "Welcome to KURSHA",
  "summary": "News and stories from KURSHA",
  "body": "Blog text goes here.",
  "status": "published"
}
```

### Custom pages

Custom pages are managed separately from the editorial `pages` content type. Admins and superadmins can create pages with ordered text, image/banner, video, link, and call-to-action sections; choose a layout; set SEO fields; and add published pages to the main or footer navigation. Draft and unpublished pages are private. Scheduled pages become public once `publishAt` is reached; no background scheduler is required because public page and menu requests check the publication time.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/pages/public/:slug` | —; published page only |
| GET | `http://localhost:7000/api/pages/menu/main` | —; public pages enabled for main navigation |
| GET | `http://localhost:7000/api/pages/menu/footer` | —; public pages enabled for footer navigation |
| GET | `http://localhost:7000/api/pages/admin` | —; admin bearer token |
| GET | `http://localhost:7000/api/pages/admin/:id` | —; admin bearer token |
| POST | `http://localhost:7000/api/pages` | JSON page fields; admin bearer token |
| PUT | `http://localhost:7000/api/pages/:id` | JSON page fields to update; admin bearer token |
| DELETE | `http://localhost:7000/api/pages/:id` | —; admin bearer token |

Page fields include `title`, unique lowercase-hyphenated `slug`, optional `navLabel`, `layout` (`standard`, `wide`, `landing`), `status` (`draft`, `published`, `unpublished`, `scheduled`), optional ISO `publishAt`, `seoTitle`, `seoDescription`, `showInMainNav`, `showInFooter`, and an ordered `sections` array. Section `type` may be `heading`, `paragraph`, `image`, `banner`, `video`, `link`, or `button`; optional `placement` selects `main` or `sidebar` (defaults to `main`). Text and media URLs are stored on each section. Upload image/video files through the Media API first, then use the returned URL in the section.

### Media

All media routes require an admin or superadmin bearer token.

| Method | URL | Body |
| --- | --- | --- |
| GET | `http://localhost:7000/api/media` | —; optional query: `page`, `limit`, `category`, `mimeType` |
| POST | `http://localhost:7000/api/media` | `multipart/form-data`: `file`, optional `altText`, `caption`, `category` |
| PATCH | `http://localhost:7000/api/media/:id` | JSON: `altText`, `caption`, `category` |
| PUT | `http://localhost:7000/api/media/:id` | JSON: `altText`, `caption`, `category` |
| DELETE | `http://localhost:7000/api/media/:id` | — |

Uploads are limited to 30 MB and accept JPEG, PNG, GIF, WebP, SVG, MP4, WebM, QuickTime, and PDF files.
